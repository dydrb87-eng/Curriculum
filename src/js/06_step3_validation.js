    // 5. STEP 3: 교과군 선택 조건 검증 엔진 및 UI 관리 모듈
    // =========================================================================

    const STEP3_COLOR_SCHEMES = {
      blue: { key: 'blue', label: '블루', badge: 'bg-blue-50 text-blue-700 border-blue-200', border: 'border-blue-200', dot: 'bg-blue-400', ring: 'ring-blue-300' },
      emerald: { key: 'emerald', label: '에메랄드', badge: 'bg-emerald-50 text-emerald-700 border-emerald-200', border: 'border-emerald-200', dot: 'bg-emerald-400', ring: 'ring-emerald-300' },
      purple: { key: 'purple', label: '퍼플', badge: 'bg-purple-50 text-purple-700 border-purple-200', border: 'border-purple-200', dot: 'bg-purple-400', ring: 'ring-purple-300' },
      amber: { key: 'amber', label: '앰버', badge: 'bg-amber-50 text-amber-800 border-amber-200', border: 'border-amber-200', dot: 'bg-amber-400', ring: 'ring-amber-300' },
      rose: { key: 'rose', label: '로즈', badge: 'bg-rose-50 text-rose-700 border-rose-200', border: 'border-rose-200', dot: 'bg-rose-400', ring: 'ring-rose-300' },
      cyan: { key: 'cyan', label: '시안', badge: 'bg-cyan-50 text-cyan-700 border-cyan-200', border: 'border-cyan-200', dot: 'bg-cyan-400', ring: 'ring-cyan-300' },
      indigo: { key: 'indigo', label: '인디고', badge: 'bg-indigo-50 text-indigo-700 border-indigo-200', border: 'border-indigo-200', dot: 'bg-indigo-400', ring: 'ring-indigo-300' },
      slate: { key: 'slate', label: '그레이', badge: 'bg-slate-50 text-slate-700 border-slate-200', border: 'border-slate-200', dot: 'bg-slate-400', ring: 'ring-slate-300' }
    };

    let _step3ActiveSubTab = 'results'; // 'results' | 'categories' | 'mappings'
    let _step3ResultFilters = {
      status: 'all', // 초기값: 전체 학생 (위반·중복 학생이 최상단에 우선 정렬됨)
      grade: '3학년', // 3단계 이수 검증은 오직 3학년만 대상!
      classNum: 'all',
      categoryId: 'all',
      search: ''
    };
    let _step3MappingFilters = {
      grade: 'all',
      categoryId: 'all',
      search: ''
    };
    let _step3SelectedSubjectIds = new Set();
    window._step3LastValidationResult = null;

    function syncStep3ValidationResultToState() {
      if (!window._step3LastValidationResult) return;
      try {
        const snapshot = JSON.parse(JSON.stringify(window._step3LastValidationResult));
        if (typeof AppState !== 'undefined' && AppState) {
          AppState.step3LastValidationResult = snapshot;
        }
        if (typeof MultiState !== 'undefined' && MultiState) {
          MultiState.step3LastValidationResult = snapshot;
          const curAY = MultiState.activeAcademicYear || '2027학년도';
          if (!MultiState.step3ValidationResultsByAcademicYear) {
            MultiState.step3ValidationResultsByAcademicYear = {};
          }
          MultiState.step3ValidationResultsByAcademicYear[curAY] = snapshot;

          const acadData = (typeof getAcadData === 'function') ? getAcadData() : (MultiState.data?.[curAY] || {});
          const curDate = MultiState.activeYear;
          if (acadData && curDate && acadData[curDate]) {
            if (acadData[curDate]['3학년']) {
              acadData[curDate]['3학년'].step3LastValidationResult = snapshot;
            }
            if (acadData[curDate][MultiState.activeGrade]) {
              acadData[curDate][MultiState.activeGrade].step3LastValidationResult = snapshot;
            }
          }
        }
      } catch (err) {
        console.warn('syncStep3ValidationResultToState error:', err);
      }
    }
    window.syncStep3ValidationResultToState = syncStep3ValidationResultToState;

    function restoreStep3ValidationResultFromState() {
      try {
        const curAY = (typeof MultiState !== 'undefined' && MultiState && MultiState.activeAcademicYear) ? MultiState.activeAcademicYear : '2027학년도';
        const acadData = (typeof getAcadData === 'function') ? getAcadData() : (MultiState?.data?.[curAY] || {});
        const curDate = MultiState?.activeYear;
        const curDateData = (acadData && curDate) ? acadData[curDate] : null;

        const candidate = (typeof AppState !== 'undefined' && AppState && AppState.step3LastValidationResult)
          || (typeof MultiState !== 'undefined' && MultiState && MultiState.step3LastValidationResult)
          || (typeof MultiState !== 'undefined' && MultiState && MultiState.step3ValidationResultsByAcademicYear && MultiState.step3ValidationResultsByAcademicYear[curAY])
          || curDateData?.['3학년']?.step3LastValidationResult
          || curDateData?.[MultiState?.activeGrade]?.step3LastValidationResult;

        if (candidate && candidate.results && Array.isArray(candidate.results)) {
          window._step3LastValidationResult = JSON.parse(JSON.stringify(candidate));
          return window._step3LastValidationResult;
        }
      } catch (err) {
        console.warn('restoreStep3ValidationResultFromState error:', err);
      }
      return null;
    }
    window.restoreStep3ValidationResultFromState = restoreStep3ValidationResultFromState;

    function getStep3Data(acadYear = null) {
      // 모든 학년도 및 모든 기준 날짜에서 교과군 및 이수조건 설정값을 전역 공유(sharedSubjectGroups)
      if (!MultiState.sharedSubjectGroups || typeof MultiState.sharedSubjectGroups !== 'object') {
        let initialData = null;
        if (MultiState.subjectGroupsByAcademicYear && typeof MultiState.subjectGroupsByAcademicYear === 'object') {
          for (const y of Object.keys(MultiState.subjectGroupsByAcademicYear)) {
            const candidate = MultiState.subjectGroupsByAcademicYear[y];
            if (candidate && Array.isArray(candidate.categories) && candidate.categories.length > 0) {
              initialData = candidate;
              break;
            }
          }
          if (!initialData) {
            const ay = MultiState.activeAcademicYear || '2027학년도';
            initialData = MultiState.subjectGroupsByAcademicYear[ay];
          }
        }
        if (initialData) {
          MultiState.sharedSubjectGroups = JSON.parse(JSON.stringify(initialData));
        } else {
          MultiState.sharedSubjectGroups = {
            categories: [],
            mappings: {},
            explicitlyUnmapped: {},
            excludedSubjects: {},
            studentCategoryExceptions: {}
          };
        }
      }
      // 요구사항: 검증 제외 기본 체크 해제 보장
      if (!MultiState.sharedSubjectGroups._allExcludedCleared) {
        MultiState.sharedSubjectGroups.excludedSubjects = {};
        MultiState.sharedSubjectGroups._allExcludedCleared = true;
      }
      const data = MultiState.sharedSubjectGroups;
      if (!Array.isArray(data.categories)) data.categories = [];
      if (!data.mappings || typeof data.mappings !== 'object') data.mappings = {};
      if (!data.explicitlyUnmapped || typeof data.explicitlyUnmapped !== 'object') data.explicitlyUnmapped = {};
      if (!data.excludedSubjects || typeof data.excludedSubjects !== 'object') data.excludedSubjects = {};
      if (!data.studentCategoryExceptions || typeof data.studentCategoryExceptions !== 'object') data.studentCategoryExceptions = {};

      // 웹 자체 기본 교과군 등록 (비어 있고 아직 기본 등록 전이면 자동 세팅)
      if (data.categories.length === 0 && !data._defaultsLoaded && typeof createDefaultStep3Categories === 'function') {
        data.categories = createDefaultStep3Categories();
        data._defaultsLoaded = true;
      }

      // 2022 개정 192개 선택과목 기본 교과군 매핑 자동 적용 (최초 1회)
      if (!data._master2022Applied && data.categories.length > 0 && typeof applyDefault2022ElectiveMappings === 'function') {
        applyDefault2022ElectiveMappings(data);
        data._master2022Applied = true;
      }

      // 기존 '탐구 (사회)' / '탐구 (과학)' 명칭을 '사회' / '과학'으로 통일
      data.categories.forEach(c => {
        if (c && c.name) {
          c.name = normalizeTransferCategoryDisplayName(c.name);
        }
      });

      // 기존 통합 '체육·예술' 교과군이 남아 있는 경우 삭제하고 '체육', '예술'로 분리
      const peArtIdx = data.categories.findIndex(c => c && (c.name === '체육·예술' || c.name === '체육 예술'));
      if (peArtIdx !== -1) {
        const oldPeArt = data.categories[peArtIdx];
        data.categories.splice(peArtIdx, 1);
        const peCat = data.categories.find(c => c.name === '체육') || { id: 'cat_pe_' + Date.now(), name: '체육', color: 'teal', targetGrade: '전체', targetSemester: 'all', ruleType: 'none', minCredits: 0, maxCredits: 0, minCount: 0, maxCount: 0, exactCount: 0 };
        const artCat = data.categories.find(c => c.name === '예술') || { id: 'cat_art_' + (Date.now() + 1), name: '예술', color: 'purple', targetGrade: '전체', targetSemester: 'all', ruleType: 'min', minCredits: 1, maxCredits: 0, minCount: 1, maxCount: 0, exactCount: 0 };
        if (!data.categories.some(c => c.name === '체육')) data.categories.push(peCat);
        if (!data.categories.some(c => c.name === '예술')) data.categories.push(artCat);
        Object.keys(data.mappings).forEach(k => {
          if (data.mappings[k] === oldPeArt.id) {
            const subj = k.includes('::') ? k.split('::')[1] : k;
            const g = (typeof getDefault2022GroupForSubject === 'function') ? getDefault2022GroupForSubject(subj) : null;
            data.mappings[k] = (g === '체육' || /체육|스포츠|운동|건강/.test(subj)) ? peCat.id : artCat.id;
          }
        });
      }

      // 교과군 표준 순서 정렬: 국어, 수학, 영어, 한국사, 사회, 과학, 체육, 예술, 기술·가정, 정보, 제2외국어, 한문, 교양, 생활·교양 등, 국어/영어/수학
      const orderPriority = ['국어', '수학', '영어', '한국사', '사회', '과학', '체육', '예술', '기술·가정', '정보', '제2외국어', '한문', '교양', '생활·교양·기술·가정·정보·제2외국어', '국어/영어/수학', '국어/수학/영어'];
      data.categories.sort((a, b) => {
        const ia = orderPriority.indexOf(a.name);
        const ib = orderPriority.indexOf(b.name);
        if (ia === -1 && ib === -1) return 0;
        if (ia === -1) return 1;
        if (ib === -1) return -1;
        return ia - ib;
      });

      // 기존에 '생활·교양·기술·가정·정보·제2외국어' 하나로 묶여 있던 교과군을 '기술·가정', '정보', '제2외국어', '한문', '교양'으로 자동 분리(이수조건용 합산 그룹은 유지)
      const combinedLifeCat = (data.categories || []).find(c => isCombinedLifeLiberalExactName(c.name));
      const subLifeDefs = [
        { key: '기술·가정', idPrefix: 'cat_tech_', color: 'cyan' },
        { key: '정보', idPrefix: 'cat_info_', color: 'sky' },
        { key: '제2외국어', idPrefix: 'cat_lang2_', color: 'teal' },
        { key: '한문', idPrefix: 'cat_hanmun_', color: 'amber' },
        { key: '교양', idPrefix: 'cat_liberal_', color: 'emerald' }
      ];
      let addedLifeSub = false;
      subLifeDefs.forEach((def, idx) => {
        if (!data.categories.some(c => String(c.name || '').replace(/[\s·]/g, '') === def.key.replace(/[\s·]/g, ''))) {
          data.categories.push({
            id: def.idPrefix + (Date.now() + 100 + idx),
            name: def.key,
            color: def.color,
            targetGrade: '전체',
            targetSemester: 'all',
            ruleType: 'none',
            minCredits: 0,
            maxCredits: 0,
            minCount: 0,
            maxCount: 0,
            exactCount: 0
          });
          addedLifeSub = true;
        }
      });
      if (combinedLifeCat && data.mappings) {
        const findSubCatByKey = (kName) => data.categories.find(c => String(c.name || '').replace(/[\s·]/g, '') === kName.replace(/[\s·]/g, ''));
        const inferLifeSubGroup = (subjName) => {
          const clean = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(subjName) : String(subjName || '').trim();
          const g22 = (typeof getDefault2022GroupForSubject === 'function') ? getDefault2022GroupForSubject(clean) : null;
          if (g22 && subLifeDefs.some(d => d.key === g22)) return g22;
          const n = clean.replace(/\s+/g, '');
          if (/정보|인공지능|데이터|소프트웨어|프로그래밍|코딩/.test(n)) return '정보';
          if (/한문/.test(n)) return '한문';
          if (/일본어|중국어|프랑스어|독일어|스페인어|러시아어|아랍어|베트남어|제2외국어/.test(n)) return '제2외국어';
          if (/기술|가정|공학|농업|해양|지식재산|로봇|생활과학|생애|아동/.test(n)) return '기술·가정';
          return '교양';
        };
        const migrateMapObj = (mapObj) => {
          if (!mapObj) return;
          Object.keys(mapObj).forEach(k => {
            if (mapObj[k] === combinedLifeCat.id) {
              const subjPart = k.includes('::') ? k.split('::').slice(1).join('::') : k;
              const targetKey = inferLifeSubGroup(subjPart);
              const subCat = findSubCatByKey(targetKey);
              if (subCat) mapObj[k] = subCat.id;
            }
          });
        };
        migrateMapObj(data.mappings);
        migrateMapObj(data.manualMappings);
      }
      if (addedLifeSub) {
        data.categories.sort((a, b) => {
          const ia = orderPriority.indexOf(a.name);
          const ib = orderPriority.indexOf(b.name);
          if (ia === -1 && ib === -1) return 0;
          if (ia === -1) return 1;
          if (ib === -1) return -1;
          return ia - ib;
        });
      }

      // 기존에 '기초 (국·영·수)' / '국영수' 합쳐진 교과군이 남아 있는 경우 국어, 수학, 영어로 자동 분리 마이그레이션
      // (단, 통합 이수조건 전용 '국어/수학/영어'는 유지)
      const combinedIdx = data.categories.findIndex(c => {
        if (!c || !c.name) return false;
        if (isCombinedKorEngMathExactName(c.name)) return false;
        const n = String(c.name).replace(/\s+/g, '');
        return (/국/.test(n) && /영/.test(n)) || (/국/.test(n) && /수/.test(n)) || (/영/.test(n) && /수/.test(n)) || n === '기초';
      });
      if (combinedIdx !== -1) {
        const oldCat = data.categories[combinedIdx];
        const baseId = oldCat.id || ('cat_' + Date.now());
        const korCat = { id: `${baseId}_kor`, name: '국어', color: 'blue', targetGrade: oldCat.targetGrade || '전체', targetSemester: oldCat.targetSemester || 'all', ruleType: 'min', minCredits: 4, maxCredits: 0, minCount: 1, maxCount: 0, exactCount: 0 };
        const mathCat = { id: `${baseId}_math`, name: '수학', color: 'cyan', targetGrade: oldCat.targetGrade || '전체', targetSemester: oldCat.targetSemester || 'all', ruleType: 'min', minCredits: 4, maxCredits: 0, minCount: 1, maxCount: 0, exactCount: 0 };
        const engCat = { id: `${baseId}_eng`, name: '영어', color: 'indigo', targetGrade: oldCat.targetGrade || '전체', targetSemester: oldCat.targetSemester || 'all', ruleType: 'min', minCredits: 4, maxCredits: 0, minCount: 1, maxCount: 0, exactCount: 0 };

        const toInsert = [];
        if (!data.categories.some(c => c.name === '국어')) toInsert.push(korCat);
        if (!data.categories.some(c => c.name === '수학')) toInsert.push(mathCat);
        if (!data.categories.some(c => c.name === '영어')) toInsert.push(engCat);
        data.categories.splice(combinedIdx, 1, ...toInsert);

        // 기존 합쳐진 ID에 배정된 과목들을 국어/수학/영어 키워드로 자동 분배
        Object.keys(data.mappings).forEach(k => {
          if (data.mappings[k] === oldCat.id) {
            if (/영어|영미/.test(k)) data.mappings[k] = (data.categories.find(c => c.name === '영어') || engCat).id;
            else if (/수학|미적분|확률|통계|기하|대수/.test(k)) data.mappings[k] = (data.categories.find(c => c.name === '수학') || mathCat).id;
            else if (/국어|문학|독서|화법|작문|언어|매체|고전/.test(k)) data.mappings[k] = (data.categories.find(c => c.name === '국어') || korCat).id;
            else delete data.mappings[k];
          }
        });
      }

      if (!data._defaultRulesSyncedV2 && typeof applyDefaultRulesToCategories === 'function') {
        applyDefaultRulesToCategories(data.categories);
        data._defaultRulesSyncedV2 = true;
        if (typeof window !== 'undefined' && window._step3LastValidationResult && !window._step3ResyncScheduled) {
          window._step3ResyncScheduled = true;
          setTimeout(() => {
            window._step3ResyncScheduled = false;
            if (typeof runStep3Validation === 'function') {
              runStep3Validation(false);
            }
          }, 0);
        }
      }

      return data;
    }

    let _neisSubjectCache = new Map();
    let _neisSubjectCacheKey = '';

    function invalidateNeisSubjectCache() {
      _neisSubjectCache.clear();
      _neisSubjectCacheKey = '';
      _excludedSubjectCache.clear();
    }
    window.invalidateNeisSubjectCache = invalidateNeisSubjectCache;

    function getSubjectNeisInfo(subj, grade = null) {
      if (!subj) return null;
      const ay = MultiState?.activeAcademicYear || '2027학년도';
      const norm = (typeof normalizeSubject === 'function') ? normalizeSubject(subj) : String(subj || '').replace(/\s+/g, '').toLowerCase();
      
      const cacheKey = `${ay}`;
      if (_neisSubjectCacheKey !== cacheKey) {
        _neisSubjectCache.clear();
        _neisSubjectCacheKey = cacheKey;
        
        // 1회성 O(1) 해시 맵 빌드: 반복 탐색 오버헤드 0초화
        const neisCurricMap = MultiState?.neisCurriculumsByAcademicYear?.[ay] || {};
        for (const g of Object.keys(neisCurricMap)) {
          const parsed = neisCurricMap[g];
          if (parsed && Array.isArray(parsed.subjects)) {
            parsed.subjects.forEach(s => {
              if (s && s.subject) {
                const sNorm = (typeof normalizeSubject === 'function') ? normalizeSubject(s.subject) : String(s.subject).replace(/\s+/g, '').toLowerCase();
                if (!_neisSubjectCache.has(sNorm)) {
                  _neisSubjectCache.set(sNorm, s);
                }
              }
            });
          }
        }
        if (AppState?.neisCurriculum && Array.isArray(AppState.neisCurriculum.subjects)) {
          AppState.neisCurriculum.subjects.forEach(s => {
            if (s && s.subject) {
              const sNorm = (typeof normalizeSubject === 'function') ? normalizeSubject(s.subject) : String(s.subject).replace(/\s+/g, '').toLowerCase();
              if (!_neisSubjectCache.has(sNorm)) {
                _neisSubjectCache.set(sNorm, s);
              }
            }
          });
        }
      }

      return _neisSubjectCache.get(norm) || null;
    }
    window.getSubjectNeisInfo = getSubjectNeisInfo;

    let _excludedSubjectCache = new Map();

    function isSubjectExcludedFromValidation(subj, grade = null) {
      if (!subj) return false;
      const sData = getStep3Data();
      const norm = (typeof normalizeSubject === 'function') ? normalizeSubject(subj) : String(subj || '').replace(/\s+/g, '').toLowerCase();
      
      // 사용자가 수동으로 체크 또는 체크해제한 내역이 있다면 그 설정 우선
      if (sData.excludedSubjects && typeof sData.excludedSubjects[norm] === 'boolean') {
        return sData.excludedSubjects[norm];
      }

      if (_excludedSubjectCache.has(norm)) {
        return _excludedSubjectCache.get(norm);
      }

      // [요구사항] 입학생 교육과정 편성표 상의 '공통' 과목인 경우 기본 검증 제외(true)
      const neisInfo = (typeof getSubjectNeisInfo === 'function') ? getSubjectNeisInfo(subj, grade) : null;
      const isEx = !!(neisInfo && (neisInfo.subjectType === '공통' || neisInfo.isCommon));
      _excludedSubjectCache.set(norm, isEx);
      return isEx;
    }
    window.isSubjectExcludedFromValidation = isSubjectExcludedFromValidation;

    function toggleSubjectValidationExclusion(grade, subj, isExcluded) {
      const sData = getStep3Data();
      if (!sData.excludedSubjects) sData.excludedSubjects = {};
      const norm = (typeof normalizeSubject === 'function') ? normalizeSubject(subj) : String(subj || '').replace(/\s+/g, '').toLowerCase();
      sData.excludedSubjects[norm] = Boolean(isExcluded);
      _excludedSubjectCache.clear();
      saveStep3Data(sData);
      if (typeof renderScmModal === 'function') {
        renderScmModal();
      }
    }
    window.toggleSubjectValidationExclusion = toggleSubjectValidationExclusion;

    // ==========================================
    // [3단계] 학생별 교과군 선택 과목 예외(카운트 제외) 관리
    // ==========================================
    let _currentExceptionEditingStudent = null;

    function getStudentExceptionKey(grade, classNum, studentNum, name) {
      const g = String(grade || '').replace(/[^0-9]/g, '');
      const c = String(parseInt(String(classNum || '').replace(/[^0-9]/g, ''), 10) || String(classNum || '').trim());
      const s = String(parseInt(String(studentNum || '').replace(/[^0-9]/g, ''), 10) || String(studentNum || '').trim());
      const n = String(name || '').trim().replace(/\s+/g, '');
      return `${g}_${c}_${s}_${n}`;
    }
    window.getStudentExceptionKey = getStudentExceptionKey;

    function getLinkedExceptionCatIds(catId) {
      if (!catId) return [];
      const sData = getStep3Data();
      const cats = sData.categories || [];
      const cat = cats.find(c => c.id === catId);
      if (!cat) return [catId];
      if (isCombinedKorEngMathExactName(cat.name)) {
        const subIds = cats.filter(c => isKorOrEngOrMathCategoryName(c.name)).map(c => c.id);
        return [catId, ...subIds];
      }
      if (isKorOrEngOrMathCategoryName(cat.name)) {
        const kemCat = cats.find(c => isCombinedKorEngMathExactName(c.name));
        return kemCat ? [catId, kemCat.id] : [catId];
      }
      return [catId];
    }

    function isStudentCategorySubjectExcluded(grade, classNum, studentNum, name, catId, subj) {
      if (!subj) return false;
      const sData = getStep3Data();
      if (!sData.studentCategoryExceptions) return false;
      const stKey = getStudentExceptionKey(grade, classNum, studentNum, name);
      const cleanSubj = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(subj) : subj;
      const normSubj = (typeof normalizeSubject === 'function') ? normalizeSubject(cleanSubj) : String(cleanSubj || '').replace(/\s+/g, '').toLowerCase();

      // 1. 카테고리별 예외 확인 (국어/수학/영어 <-> 국어/영어/수학 연동 포함)
      const targetCatIds = getLinkedExceptionCatIds(catId);
      for (const cid of targetCatIds) {
        if (sData.studentCategoryExceptions[`${stKey}::${cid}::${normSubj}`] === true) return true;
        if (sData.studentCategoryExceptions[`${stKey}::${cid}::${cleanSubj}`] === true) return true;
        if (sData.studentCategoryExceptions[`${stKey}::${cid}::${subj}`] === true) return true;
      }
      // 2. 학생 전체 교과군 공통 예외 확인 (* 와일드카드)
      if (sData.studentCategoryExceptions[`${stKey}::*::${normSubj}`] === true) return true;
      if (sData.studentCategoryExceptions[`${stKey}::*::${cleanSubj}`] === true) return true;
      if (sData.studentCategoryExceptions[`${stKey}::*::${subj}`] === true) return true;

      return false;
    }
    window.isStudentCategorySubjectExcluded = isStudentCategorySubjectExcluded;

    let _exceptionModalDirty = false;
    let _exceptionModalBackup = null;

    function toggleStudentCategorySubjectException(grade, classNum, studentNum, name, catId, subj, isExcluded) {
      const sData = getStep3Data();
      if (!sData.studentCategoryExceptions) sData.studentCategoryExceptions = {};
      const stKey = getStudentExceptionKey(grade, classNum, studentNum, name);
      const cleanSubj = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(subj) : subj;
      const normSubj = (typeof normalizeSubject === 'function') ? normalizeSubject(cleanSubj) : String(cleanSubj || '').replace(/\s+/g, '').toLowerCase();
      const targetCatId = catId || '*';
      const catKey = `${stKey}::${targetCatId}::${normSubj}`;

      if (isExcluded) {
        sData.studentCategoryExceptions[catKey] = true;
      } else {
        const targetCatIds = catId ? getLinkedExceptionCatIds(catId) : ['*'];
        targetCatIds.forEach(cid => {
          delete sData.studentCategoryExceptions[`${stKey}::${cid}::${normSubj}`];
          delete sData.studentCategoryExceptions[`${stKey}::${cid}::${cleanSubj}`];
          delete sData.studentCategoryExceptions[`${stKey}::${cid}::${subj}`];
        });
      }

      _exceptionModalDirty = true;

      // 모달 열었을 때의 교과군 보기 상태(전체 또는 특정 교과군) 유지 + 스크롤 유지
      const focusCatId = _currentExceptionEditingStudent ? _currentExceptionEditingStudent.catId : null;
      renderStudentCategoryExceptionModal(grade, classNum, studentNum, name, focusCatId);
    }
    window.toggleStudentCategorySubjectException = toggleStudentCategorySubjectException;

    function resetCurrentStudentExceptions() {
      if (!_currentExceptionEditingStudent) return;
      const { grade, classNum, studentNum, name, catId } = _currentExceptionEditingStudent;
      const sData = getStep3Data();
      if (!sData.studentCategoryExceptions) return;

      const stKey = getStudentExceptionKey(grade, classNum, studentNum, name);
      const prefix = `${stKey}::`;
      Object.keys(sData.studentCategoryExceptions).forEach(k => {
        if (k.startsWith(prefix)) {
          delete sData.studentCategoryExceptions[k];
        }
      });

      _exceptionModalDirty = true;
      renderStudentCategoryExceptionModal(grade, classNum, studentNum, name, catId);
    }
    window.resetCurrentStudentExceptions = resetCurrentStudentExceptions;

    function openStudentCategoryExceptionModal(grade, classNum, studentNum, name, focusCatId = null) {
      const sData = getStep3Data();
      _exceptionModalBackup = JSON.parse(JSON.stringify(sData.studentCategoryExceptions || {}));
      _currentExceptionEditingStudent = { grade, classNum, studentNum, name, catId: focusCatId };
      _exceptionModalDirty = false;
      const modal = document.getElementById('studentCategoryExceptionModal');
      if (!modal) return;

      const badge = document.getElementById('scmExceptionStudentBadge');
      if (badge) {
        badge.textContent = `${grade} ${classNum}반 ${studentNum}번 ${name}`;
      }

      renderStudentCategoryExceptionModal(grade, classNum, studentNum, name, focusCatId);
      modal.classList.remove('hidden');
    }
    window.openStudentCategoryExceptionModal = openStudentCategoryExceptionModal;

    function cancelStudentCategoryExceptionModal() {
      if (_exceptionModalDirty && _exceptionModalBackup !== null) {
        const sData = getStep3Data();
        sData.studentCategoryExceptions = JSON.parse(JSON.stringify(_exceptionModalBackup));
      }
      _exceptionModalDirty = false;
      _exceptionModalBackup = null;
      _currentExceptionEditingStudent = null;
      const modal = document.getElementById('studentCategoryExceptionModal');
      if (modal) modal.classList.add('hidden');
    }
    window.cancelStudentCategoryExceptionModal = cancelStudentCategoryExceptionModal;

    function closeStudentCategoryExceptionModal() {
      const modal = document.getElementById('studentCategoryExceptionModal');
      if (modal) modal.classList.add('hidden');
      _currentExceptionEditingStudent = null;
      _exceptionModalBackup = null;

      // '확인 및 닫기' 클릭 시 변경 사항이 있을 때만 저장 및 전체 재검증 실행
      if (_exceptionModalDirty) {
        _exceptionModalDirty = false;
        saveStep3Data(getStep3Data());
        if (typeof runStep3Validation === 'function') {
          runStep3Validation(false);
        } else if (typeof renderStep3UI === 'function') {
          renderStep3UI();
        }
      }
    }
    window.closeStudentCategoryExceptionModal = closeStudentCategoryExceptionModal;

    function renderStudentCategoryExceptionModal(grade, classNum, studentNum, name, focusCatId = null) {
      const body = document.getElementById('scmExceptionModalBody');
      if (!body) return;
      const prevScrollTop = body.scrollTop;

      const sData = getStep3Data();
      const categories = sData.categories || [];
      const valResult = window._step3LastValidationResult;

      const targetG = String(grade || '').replace(/[^0-9]/g, '');
      const targetC = String(classNum || '').replace(/[^0-9]/g, '');
      const targetS = String(studentNum || '').replace(/[^0-9]/g, '');
      const targetN = (name || '').trim();

      const stRes = valResult?.results?.find(r => {
        const rg = String(r.grade || '').replace(/[^0-9]/g, '');
        const rc = String(r.classNum || '').replace(/[^0-9]/g, '');
        const rs = String(r.studentNum || '').replace(/[^0-9]/g, '');
        const rn = (r.name || '').trim();
        return (!targetG || rg === targetG) && rc === targetC && rs === targetS && rn === targetN;
      });

      if (!stRes) {
        body.innerHTML = '<div class="p-8 text-center text-slate-400">해당 학생의 검증 데이터를 찾을 수 없습니다.</div>';
        return;
      }

      // 학생의 전체 후보 과목 수집 (3학년 선택 + 2학년 기이수/수강 과목)
      const allStudentSubjs = [];
      const sem1Subjs = Array.isArray(stRes.sem1) ? stRes.sem1 : [];
      const sem2Subjs = Array.isArray(stRes.sem2) ? stRes.sem2 : [];
      sem1Subjs.forEach(s => allStudentSubjs.push({ subject: s, source: '3학년 1학기 선택', semester: 1 }));
      sem2Subjs.forEach(s => allStudentSubjs.push({ subject: s, source: '3학년 2학기 선택', semester: 2 }));

      (stRes.priorDetails || []).forEach(cd => {
        if (!cd || !cd.subject) return;
        const isSem2 = (cd.source === '학생편성현황' || Number(cd.uploadSem) === 2);
        allStudentSubjs.push({
          subject: cd.subject,
          source: isSem2 ? '2학년 2학기 수강' : '2학년 1학기 기이수',
          semester: isSem2 ? 2 : 1
        });
      });

      const catsToRender = focusCatId 
        ? categories.filter(c => c.id === focusCatId)
        : categories;
      const activeCats = catsToRender.length > 0 ? catsToRender : categories;

      if (activeCats.length === 0) {
        body.innerHTML = '<div class="p-8 text-center text-slate-400">등록된 교과군이 없습니다.</div>';
        return;
      }

      let html = '';
      let renderedCatCount = 0;
      activeCats.forEach(cat => {
        const cColor = STEP3_COLOR_SCHEMES[cat.color] || STEP3_COLOR_SCHEMES.blue;
        const ruleDesc = formatStep3RuleDesc(cat);
        const isCombinedKemCat = (typeof isCombinedKorEngMathExactName === 'function') && isCombinedKorEngMathExactName(cat.name);
        const kemSubCatIds = isCombinedKemCat
          ? new Set(categories.filter(c => typeof isKorOrEngOrMathCategoryName === 'function' && isKorOrEngOrMathCategoryName(c.name)).map(c => c.id))
          : null;
        const isCombinedLifeCat = (typeof isCombinedLifeLiberalExactName === 'function') && isCombinedLifeLiberalExactName(cat.name);
        const lifeSubCatIds = isCombinedLifeCat
          ? new Set(categories.filter(c => typeof isLifeLiberalSubCategoryName === 'function' && isLifeLiberalSubCategoryName(c.name)).map(c => c.id))
          : null;

        // 이 교과군에 속한 학생의 과목들 찾기
        const matchingSubjs = allStudentSubjs.filter(cand => {
          const cId = getSubjectCategory(cand.subject, grade)
            || getSubjectCategory(cand.subject, null)
            || getSubjectCategory(cand.subject, '3학년')
            || getSubjectCategory(cand.subject, '2학년')
            || getSubjectCategory(cand.subject, '1학년');
          return !!cId && (
            cId === cat.id ||
            (isCombinedKemCat && kemSubCatIds.has(cId)) ||
            (isCombinedLifeCat && lifeSubCatIds.has(cId))
          );
        });

        // 검증 결과(evaluations)에 이미 잡힌 인정/예외 과목도 누락 없이 보완
        const ev = (stRes.evaluations || []).find(e => e.categoryId === cat.id || (e.category && e.category.id === cat.id));
        if (ev) {
          const evSubjs = [...(ev.subjects || []), ...(ev.excludedSubjects || [])];
          evSubjs.forEach(sName => {
            const cleanS = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(sName) : sName;
            if (!matchingSubjs.some(m => ((typeof getBaseSubjectName === 'function') ? getBaseSubjectName(m.subject) : m.subject) === cleanS)) {
              matchingSubjs.push({ subject: sName, source: '이수/선택 과목', semester: 1 });
            }
          });
        }

        const uniqueMatching = [];
        const seen = new Set();
        matchingSubjs.forEach(m => {
          const clean = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(m.subject) : m.subject;
          if (!seen.has(clean)) {
            seen.add(clean);
            uniqueMatching.push({ ...m, cleanSubj: clean });
          }
        });

        if (uniqueMatching.length === 0 && !focusCatId) {
          return;
        }
        renderedCatCount++;

        html += `
          <div class="p-4 rounded-2xl border border-slate-200 bg-white space-y-2.5 shadow-2xs">
            <div class="flex items-center justify-between pb-2 border-b border-slate-100 flex-wrap gap-1.5">
              <div class="flex items-center gap-2">
                <span class="w-2.5 h-2.5 rounded-full ${cColor.dot}"></span>
                <span class="text-sm font-black text-slate-900">${cat.name}</span>
                <span class="text-[11px] font-bold px-2 py-0.5 rounded-full ${cColor.badge}">${cat.ruleType === 'none' ? '조건 없음' : ruleDesc}</span>
              </div>
              <span class="text-[11px] text-slate-500 font-medium">인정 대상 과목: ${uniqueMatching.length}개</span>
            </div>
        `;

        if (uniqueMatching.length === 0) {
          html += `
            <div class="p-4 rounded-xl bg-slate-50 text-center text-slate-400 text-xs italic">
              이 교과군에 해당하는 학생의 선택/기이수 과목이 없습니다.
            </div>
          `;
        } else {
          html += '<div class="space-y-1.5">';
          uniqueMatching.forEach(item => {
            const isEx = isStudentCategorySubjectExcluded(grade, classNum, studentNum, name, cat.id, item.cleanSubj);
            html += `
              <label class="flex items-center justify-between p-2.5 rounded-xl border transition-all cursor-pointer select-none ${isEx ? 'bg-rose-50/70 border-rose-300' : 'bg-slate-50 hover:bg-indigo-50/50 border-slate-200'}">
                <div class="flex items-center gap-2 min-w-0">
                  <input type="checkbox" 
                         ${isEx ? 'checked' : ''} 
                         onchange="window.toggleStudentCategorySubjectException('${grade}', '${classNum}', '${studentNum}', decodeURIComponent('${encodeURIComponent(name)}'), '${cat.id}', decodeURIComponent('${encodeURIComponent(item.cleanSubj)}'), this.checked);" 
                         class="rounded border-slate-300 text-rose-600 focus:ring-rose-500 w-4 h-4 cursor-pointer shrink-0" />
                  <div class="min-w-0">
                    <span class="text-xs font-black ${isEx ? 'line-through text-slate-400' : 'text-slate-800'}">${item.cleanSubj}</span>
                    <span class="text-[10px] text-slate-500 ml-1.5 font-medium">(${item.source})</span>
                  </div>
                </div>
                <div class="shrink-0">
                  ${isEx 
                    ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 border border-rose-300">🚫 카운트 제외됨</span>' 
                    : '<span class="px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-100 text-emerald-800 border border-emerald-300">✅ 카운트 인정</span>'}
                </div>
              </label>
            `;
          });
          html += '</div>';
        }

        html += '</div>';
      });

      body.innerHTML = renderedCatCount > 0
        ? html
        : '<div class="p-8 text-center text-slate-400">이 학생에게 배정된 교과군 선택/기이수 과목이 없습니다.</div>';
      body.scrollTop = prevScrollTop;
    }
    window.renderStudentCategoryExceptionModal = renderStudentCategoryExceptionModal;


    function saveStep3Data(data, acadYear = null) {
      // 1. 전역 공유 객체에 저장 (모든 학년도 및 모든 기준 날짜에서 100% 공유)
      MultiState.sharedSubjectGroups = data;

      // 2. 하위 호환성을 위해 모든 학년도 슬롯에도 동기화
      if (!MultiState.subjectGroupsByAcademicYear) MultiState.subjectGroupsByAcademicYear = {};
      const ayList = MultiState.academicYearsList || ['2027학년도'];
      ayList.forEach(ay => {
        MultiState.subjectGroupsByAcademicYear[ay] = data;
      });
      const curAY = MultiState.activeAcademicYear || '2027학년도';
      MultiState.subjectGroupsByAcademicYear[curAY] = data;

      saveAllState();
    }

    function isCombinedKorEngMathExactName(name) {
      const compact = String(name || '').replace(/[\s·\/,&+()-]+/g, '');
      return compact === '국어수학영어' || compact === '국어영어수학' || compact === '국영수' || compact === '국수영';
    }

    function isKorOrEngOrMathCategoryName(name) {
      const n = String(name || '').trim();
      return n === '국어' || n === '수학' || n === '영어';
    }

    function isCombinedLifeLiberalExactName(name) {
      const compact = String(name || '').replace(/[\s·\/,&+()-]+/g, '');
      return compact === '생활교양기술가정정보제2외국어' || compact === '생활교양등' || compact === '생활교양';
    }

    function isLifeLiberalSubCategoryName(name) {
      const compact = String(name || '').replace(/[\s·\/,&+()-]+/g, '');
      return ['기술가정', '정보', '제2외국어', '한문', '교양'].includes(compact);
    }

    function createDefaultStep3Categories() {
      const now = Date.now();
      return [
        {
          id: 'cat_kor_' + now,
          name: '국어',
          color: 'blue',
          targetGrade: '전체',
          targetSemester: 'all',
          ruleType: 'none',
          minCredits: 0,
          maxCredits: 0,
          minCount: 0,
          maxCount: 0,
          exactCount: 0
        },
        {
          id: 'cat_math_' + (now + 10),
          name: '수학',
          color: 'cyan',
          targetGrade: '전체',
          targetSemester: 'all',
          ruleType: 'none',
          minCredits: 0,
          maxCredits: 0,
          minCount: 0,
          maxCount: 0,
          exactCount: 0
        },
        {
          id: 'cat_eng_' + (now + 20),
          name: '영어',
          color: 'indigo',
          targetGrade: '전체',
          targetSemester: 'all',
          ruleType: 'none',
          minCredits: 0,
          maxCredits: 0,
          minCount: 0,
          maxCount: 0,
          exactCount: 0
        },
        {
          id: 'cat_history_' + (now + 6),
          name: '한국사',
          color: 'rose',
          targetGrade: '전체',
          targetSemester: 'all',
          ruleType: 'min',
          minCredits: 4,
          maxCredits: 0,
          minCount: 1,
          maxCount: 0,
          exactCount: 0
        },
        {
          id: 'cat_inquiry_soc_' + (now + 1),
          name: '사회',
          color: 'amber',
          targetGrade: '전체',
          targetSemester: 'all',
          ruleType: 'none',
          minCredits: 0,
          maxCredits: 0,
          minCount: 0,
          maxCount: 0,
          exactCount: 0
        },
        {
          id: 'cat_inquiry_sci_' + (now + 2),
          name: '과학',
          color: 'emerald',
          targetGrade: '전체',
          targetSemester: 'all',
          ruleType: 'none',
          minCredits: 0,
          maxCredits: 0,
          minCount: 0,
          maxCount: 0,
          exactCount: 0
        },
        {
          id: 'cat_pe_' + (now + 3),
          name: '체육',
          color: 'teal',
          targetGrade: '전체',
          targetSemester: 'all',
          ruleType: 'none',
          minCredits: 0,
          maxCredits: 0,
          minCount: 0,
          maxCount: 0,
          exactCount: 0
        },
        {
          id: 'cat_art_' + (now + 4),
          name: '예술',
          color: 'purple',
          targetGrade: '전체',
          targetSemester: 'all',
          ruleType: 'min',
          minCredits: 1,
          maxCredits: 0,
          minCount: 1,
          maxCount: 0,
          exactCount: 0
        },
        {
          id: 'cat_tech_' + (now + 5),
          name: '기술·가정',
          color: 'cyan',
          targetGrade: '전체',
          targetSemester: 'all',
          ruleType: 'none',
          minCredits: 0,
          maxCredits: 0,
          minCount: 0,
          maxCount: 0,
          exactCount: 0
        },
        {
          id: 'cat_info_' + (now + 6),
          name: '정보',
          color: 'sky',
          targetGrade: '전체',
          targetSemester: 'all',
          ruleType: 'none',
          minCredits: 0,
          maxCredits: 0,
          minCount: 0,
          maxCount: 0,
          exactCount: 0
        },
        {
          id: 'cat_lang2_' + (now + 7),
          name: '제2외국어',
          color: 'teal',
          targetGrade: '전체',
          targetSemester: 'all',
          ruleType: 'none',
          minCredits: 0,
          maxCredits: 0,
          minCount: 0,
          maxCount: 0,
          exactCount: 0
        },
        {
          id: 'cat_hanmun_' + (now + 8),
          name: '한문',
          color: 'amber',
          targetGrade: '전체',
          targetSemester: 'all',
          ruleType: 'none',
          minCredits: 0,
          maxCredits: 0,
          minCount: 0,
          maxCount: 0,
          exactCount: 0
        },
        {
          id: 'cat_liberal_' + (now + 9),
          name: '교양',
          color: 'emerald',
          targetGrade: '전체',
          targetSemester: 'all',
          ruleType: 'none',
          minCredits: 0,
          maxCredits: 0,
          minCount: 0,
          maxCount: 0,
          exactCount: 0
        },
        {
          id: 'cat_life_' + (now + 10),
          name: '생활·교양·기술·가정·정보·제2외국어',
          color: 'cyan',
          targetGrade: '전체',
          targetSemester: 'all',
          ruleType: 'min',
          minCredits: 3,
          maxCredits: 0,
          minCount: 3,
          maxCount: 0,
          exactCount: 0
        },
        {
          id: 'cat_kor_math_eng_' + (now + 30),
          name: '국어/영어/수학',
          color: 'purple',
          targetGrade: '전체',
          targetSemester: 'all',
          ruleType: 'max',
          minCredits: 0,
          maxCredits: 7,
          minCount: 0,
          maxCount: 7,
          exactCount: 0
        }
      ];
    }

    function applyDefaultRulesToCategories(categories) {
      if (!Array.isArray(categories)) return [];
      const defaults = createDefaultStep3Categories();
      defaults.forEach(def => {
        const match = categories.find(c => {
          if (!c || !c.name) return false;
          if (isCombinedKorEngMathExactName(def.name) && isCombinedKorEngMathExactName(c.name)) return true;
          return normalizeTransferCategoryDisplayName(c.name) === def.name;
        });
        if (match) {
          match.name = def.name;
          match.color = def.color;
          match.targetGrade = def.targetGrade;
          match.targetSemester = def.targetSemester;
          match.ruleType = def.ruleType;
          match.minCredits = def.minCredits;
          match.maxCredits = def.maxCredits;
          match.minCount = def.minCount;
          match.maxCount = def.maxCount;
          match.exactCount = def.exactCount;
          match.exactCredits = def.exactCount || 0;
        } else {
          categories.push(JSON.parse(JSON.stringify(def)));
        }
      });
      return categories;
    }

    // 2022 개정 교육과정 고교 선택과목 전체 목록 (192개 과목 기본 마스터 데이터)
    const DEFAULT_2022_ELECTIVE_MASTER = [
      // 국어 (11)
      { group: '국어', subject: '기본국어1', subjectType: '공통' },
      { group: '국어', subject: '기본국어2', subjectType: '공통' },
      { group: '국어', subject: '화법과 언어', subjectType: '일반 선택' },
      { group: '국어', subject: '독서와 작문', subjectType: '일반 선택' },
      { group: '국어', subject: '문학', subjectType: '일반 선택' },
      { group: '국어', subject: '주제 탐구 독서', subjectType: '진로 선택' },
      { group: '국어', subject: '문학과 영상', subjectType: '진로 선택' },
      { group: '국어', subject: '직무 의사소통', subjectType: '진로 선택' },
      { group: '국어', subject: '독서 토론과 글쓰기', subjectType: '융합 선택' },
      { group: '국어', subject: '매체 의사소통', subjectType: '융합 선택' },
      { group: '국어', subject: '언어생활 탐구', subjectType: '융합 선택' },

      // 수학 (18)
      { group: '수학', subject: '기본수학1', subjectType: '공통' },
      { group: '수학', subject: '기본수학2', subjectType: '공통' },
      { group: '수학', subject: '대수', subjectType: '일반 선택' },
      { group: '수학', subject: '미적분Ⅰ', subjectType: '일반 선택' },
      { group: '수학', subject: '확률과 통계', subjectType: '일반 선택' },
      { group: '수학', subject: '기하', subjectType: '진로 선택' },
      { group: '수학', subject: '미적분Ⅱ', subjectType: '진로 선택' },
      { group: '수학', subject: '경제 수학', subjectType: '진로 선택' },
      { group: '수학', subject: '인공지능 수학', subjectType: '진로 선택' },
      { group: '수학', subject: '직무 수학', subjectType: '진로 선택' },
      { group: '수학', subject: '수학과 문화', subjectType: '융합 선택' },
      { group: '수학', subject: '실용 통계', subjectType: '융합 선택' },
      { group: '수학', subject: '수학과제 탐구', subjectType: '융합 선택' },
      { group: '수학', subject: '전문 수학', subjectType: '진로 선택' },
      { group: '수학', subject: '이산 수학', subjectType: '진로 선택' },
      { group: '수학', subject: '고급 기하', subjectType: '진로 선택' },
      { group: '수학', subject: '고급 대수', subjectType: '진로 선택' },
      { group: '수학', subject: '고급 미적분', subjectType: '진로 선택' },

      // 영어 (21)
      { group: '영어', subject: '기본영어1', subjectType: '공통' },
      { group: '영어', subject: '기본영어2', subjectType: '공통' },
      { group: '영어', subject: '영어Ⅰ', subjectType: '일반 선택' },
      { group: '영어', subject: '영어Ⅱ', subjectType: '일반 선택' },
      { group: '영어', subject: '영어 독해와 작문', subjectType: '일반 선택' },
      { group: '영어', subject: '영미 문학 읽기', subjectType: '진로 선택' },
      { group: '영어', subject: '영어 발표와 토론', subjectType: '진로 선택' },
      { group: '영어', subject: '심화 영어', subjectType: '진로 선택' },
      { group: '영어', subject: '심화 영어 독해와 작문', subjectType: '진로 선택' },
      { group: '영어', subject: '직무 영어', subjectType: '진로 선택' },
      { group: '영어', subject: '실생활 영어 회화', subjectType: '융합 선택' },
      { group: '영어', subject: '미디어 영어', subjectType: '융합 선택' },
      { group: '영어', subject: '세계 문화와 영어', subjectType: '융합 선택' },
      { group: '영어', subject: '심화 영어 회화Ⅰ', subjectType: '진로 선택' },
      { group: '영어', subject: '심화 영어 회화Ⅱ', subjectType: '진로 선택' },
      { group: '영어', subject: '심화 영어Ⅰ', subjectType: '진로 선택' },
      { group: '영어', subject: '심화 영어Ⅱ', subjectType: '진로 선택' },
      { group: '영어', subject: '심화 영어 독해Ⅰ', subjectType: '진로 선택' },
      { group: '영어', subject: '심화 영어 독해Ⅱ', subjectType: '진로 선택' },
      { group: '영어', subject: '심화 영어 작문Ⅰ', subjectType: '진로 선택' },
      { group: '영어', subject: '심화 영어 작문Ⅱ', subjectType: '진로 선택' },

      // 사회 (30)
      { group: '사회', subject: '세계시민과 지리', subjectType: '일반 선택' },
      { group: '사회', subject: '세계사', subjectType: '일반 선택' },
      { group: '사회', subject: '사회와 문화', subjectType: '일반 선택' },
      { group: '사회', subject: '현대사회와 윤리', subjectType: '일반 선택' },
      { group: '사회', subject: '한국지리 탐구', subjectType: '진로 선택' },
      { group: '사회', subject: '도시의 미래 탐구', subjectType: '진로 선택' },
      { group: '사회', subject: '동아시아 역사 기행', subjectType: '진로 선택' },
      { group: '사회', subject: '정치', subjectType: '진로 선택' },
      { group: '사회', subject: '법과 사회', subjectType: '진로 선택' },
      { group: '사회', subject: '경제', subjectType: '진로 선택' },
      { group: '사회', subject: '윤리와 사상', subjectType: '진로 선택' },
      { group: '사회', subject: '인문학과 윤리', subjectType: '진로 선택' },
      { group: '사회', subject: '국제 관계의 이해', subjectType: '진로 선택' },
      { group: '사회', subject: '여행지리', subjectType: '융합 선택' },
      { group: '사회', subject: '역사로 탐구하는 현대 세계', subjectType: '융합 선택' },
      { group: '사회', subject: '사회문제 탐구', subjectType: '융합 선택' },
      { group: '사회', subject: '금융과 경제생활', subjectType: '융합 선택' },
      { group: '사회', subject: '윤리문제 탐구', subjectType: '융합 선택' },
      { group: '사회', subject: '기후변화와 지속가능한 세계', subjectType: '융합 선택' },
      { group: '사회', subject: '국제 정치', subjectType: '진로 선택' },
      { group: '사회', subject: '국제 경제', subjectType: '진로 선택' },
      { group: '사회', subject: '국제법', subjectType: '진로 선택' },
      { group: '사회', subject: '비교 문화', subjectType: '진로 선택' },
      { group: '사회', subject: '한국 사회의 이해', subjectType: '진로 선택' },
      { group: '사회', subject: '현대 세계의 변화', subjectType: '진로 선택' },
      { group: '사회', subject: '지역 이해', subjectType: '진로 선택' },
      { group: '사회', subject: '국제 관계와 국제 기구', subjectType: '진로 선택' },
      { group: '사회', subject: '세계 문제와 미래 사회', subjectType: '진로 선택' },
      { group: '사회', subject: '사회 탐구 방법', subjectType: '진로 선택' },
      { group: '사회', subject: '사회과제 연구', subjectType: '진로 선택' },
      { group: '사회', subject: '회계 원리', subjectType: '진로 선택' },

      // 과학 (24)
      { group: '과학', subject: '물리학', subjectType: '일반 선택' },
      { group: '과학', subject: '화학', subjectType: '일반 선택' },
      { group: '과학', subject: '생명과학', subjectType: '일반 선택' },
      { group: '과학', subject: '지구과학', subjectType: '일반 선택' },
      { group: '과학', subject: '역학과 에너지', subjectType: '진로 선택' },
      { group: '과학', subject: '전자기와 양자', subjectType: '진로 선택' },
      { group: '과학', subject: '물질과 에너지', subjectType: '진로 선택' },
      { group: '과학', subject: '화학 반응의 세계', subjectType: '진로 선택' },
      { group: '과학', subject: '세포와 물질대사', subjectType: '진로 선택' },
      { group: '과학', subject: '생물의 유전', subjectType: '진로 선택' },
      { group: '과학', subject: '지구시스템과학', subjectType: '진로 선택' },
      { group: '과학', subject: '행성우주과학', subjectType: '진로 선택' },
      { group: '과학', subject: '과학의 역사와 문화', subjectType: '융합 선택' },
      { group: '과학', subject: '기후변화와 환경생태', subjectType: '융합 선택' },
      { group: '과학', subject: '융합과학 탐구', subjectType: '융합 선택' },
      { group: '과학', subject: '고급 물리학', subjectType: '진로 선택' },
      { group: '과학', subject: '고급 화학', subjectType: '진로 선택' },
      { group: '과학', subject: '고급 생명과학', subjectType: '진로 선택' },
      { group: '과학', subject: '고급 지구과학', subjectType: '진로 선택' },
      { group: '과학', subject: '과학과제 연구', subjectType: '진로 선택' },
      { group: '과학', subject: '물리학 실험', subjectType: '융합 선택' },
      { group: '과학', subject: '화학 실험', subjectType: '융합 선택' },
      { group: '과학', subject: '생명과학 실험', subjectType: '융합 선택' },
      { group: '과학', subject: '지구과학 실험', subjectType: '융합 선택' },

      // 체육 (13)
      { group: '체육', subject: '체육1', subjectType: '일반 선택' },
      { group: '체육', subject: '체육2', subjectType: '일반 선택' },
      { group: '체육', subject: '운동과 건강', subjectType: '진로 선택' },
      { group: '체육', subject: '스포츠 문화', subjectType: '진로 선택' },
      { group: '체육', subject: '스포츠 과학', subjectType: '진로 선택' },
      { group: '체육', subject: '스포츠 생활1', subjectType: '융합 선택' },
      { group: '체육', subject: '스포츠 생활2', subjectType: '융합 선택' },
      { group: '체육', subject: '스포츠 개론', subjectType: '진로 선택' },
      { group: '체육', subject: '기초 체육 전공 실기', subjectType: '진로 선택' },
      { group: '체육', subject: '심화 체육 전공 실기', subjectType: '진로 선택' },
      { group: '체육', subject: '스포츠 경기 체력', subjectType: '진로 선택' },
      { group: '체육', subject: '스포츠 경기 분석', subjectType: '진로 선택' },
      { group: '체육', subject: '스포츠 교육', subjectType: '융합 선택' },

      // 예술 (20)
      { group: '예술', subject: '음악', subjectType: '일반 선택' },
      { group: '예술', subject: '미술', subjectType: '일반 선택' },
      { group: '예술', subject: '연극', subjectType: '일반 선택' },
      { group: '예술', subject: '음악 연주와 창작', subjectType: '진로 선택' },
      { group: '예술', subject: '음악 감상과 비평', subjectType: '진로 선택' },
      { group: '예술', subject: '미술 창작', subjectType: '진로 선택' },
      { group: '예술', subject: '미술 감상과 비평', subjectType: '진로 선택' },
      { group: '예술', subject: '음악과 미디어', subjectType: '융합 선택' },
      { group: '예술', subject: '미술과 매체', subjectType: '융합 선택' },
      { group: '예술', subject: '음악 이론', subjectType: '진로 선택' },
      { group: '예술', subject: '음악 전공 실기', subjectType: '진로 선택' },
      { group: '예술', subject: '미술 이론', subjectType: '진로 선택' },
      { group: '예술', subject: '미술 전공 실기', subjectType: '진로 선택' },
      { group: '예술', subject: '문예 창작의 이해', subjectType: '진로 선택' },
      { group: '예술', subject: '문장론', subjectType: '진로 선택' },
      { group: '예술', subject: '문학 감상과 비평', subjectType: '진로 선택' },
      { group: '예술', subject: '시 창작', subjectType: '진로 선택' },
      { group: '예술', subject: '소설 창작', subjectType: '진로 선택' },
      { group: '예술', subject: '극 창작', subjectType: '진로 선택' },
      { group: '예술', subject: '문학과 매체', subjectType: '융합 선택' },

      // 기술·가정 (7)
      { group: '기술·가정', subject: '기술·가정', subjectType: '일반 선택' },
      { group: '기술·가정', subject: '로봇과 공학세계', subjectType: '진로 선택' },
      { group: '기술·가정', subject: '생활과학 탐구', subjectType: '진로 선택' },
      { group: '기술·가정', subject: '창의 공학 설계', subjectType: '융합 선택' },
      { group: '기술·가정', subject: '지식 재산 일반', subjectType: '융합 선택' },
      { group: '기술·가정', subject: '생애 설계와 자립', subjectType: '융합 선택' },
      { group: '기술·가정', subject: '아동발달과 부모', subjectType: '융합 선택' },

      // 정보 (5)
      { group: '정보', subject: '정보', subjectType: '일반 선택' },
      { group: '정보', subject: '인공지능 기초', subjectType: '진로 선택' },
      { group: '정보', subject: '데이터 과학', subjectType: '진로 선택' },
      { group: '정보', subject: '소프트웨어와 생활', subjectType: '융합 선택' },
      { group: '정보', subject: '정보과학', subjectType: '진로 선택' },

      // 제2외국어 (32)
      { group: '제2외국어', subject: '독일어', subjectType: '일반 선택' },
      { group: '제2외국어', subject: '독일어 회화', subjectType: '진로 선택' },
      { group: '제2외국어', subject: '심화 독일어', subjectType: '진로 선택' },
      { group: '제2외국어', subject: '독일어권 문화', subjectType: '융합 선택' },
      { group: '제2외국어', subject: '프랑스어', subjectType: '일반 선택' },
      { group: '제2외국어', subject: '프랑스어 회화', subjectType: '진로 선택' },
      { group: '제2외국어', subject: '심화 프랑스어', subjectType: '진로 선택' },
      { group: '제2외국어', subject: '프랑스어권 문화', subjectType: '융합 선택' },
      { group: '제2외국어', subject: '스페인어', subjectType: '일반 선택' },
      { group: '제2외국어', subject: '스페인어 회화', subjectType: '진로 선택' },
      { group: '제2외국어', subject: '심화 스페인어', subjectType: '진로 선택' },
      { group: '제2외국어', subject: '스페인어권 문화', subjectType: '융합 선택' },
      { group: '제2외국어', subject: '중국어', subjectType: '일반 선택' },
      { group: '제2외국어', subject: '중국어 회화', subjectType: '진로 선택' },
      { group: '제2외국어', subject: '심화 중국어', subjectType: '진로 선택' },
      { group: '제2외국어', subject: '중국 문화', subjectType: '융합 선택' },
      { group: '제2외국어', subject: '일본어', subjectType: '일반 선택' },
      { group: '제2외국어', subject: '일본어 회화', subjectType: '진로 선택' },
      { group: '제2외국어', subject: '심화 일본어', subjectType: '진로 선택' },
      { group: '제2외국어', subject: '일본 문화', subjectType: '융합 선택' },
      { group: '제2외국어', subject: '러시아어', subjectType: '일반 선택' },
      { group: '제2외국어', subject: '러시아어 회화', subjectType: '진로 선택' },
      { group: '제2외국어', subject: '심화 러시아어', subjectType: '진로 선택' },
      { group: '제2외국어', subject: '러시아 문화', subjectType: '융합 선택' },
      { group: '제2외국어', subject: '아랍어', subjectType: '일반 선택' },
      { group: '제2외국어', subject: '아랍어 회화', subjectType: '진로 선택' },
      { group: '제2외국어', subject: '심화 아랍어', subjectType: '진로 선택' },
      { group: '제2외국어', subject: '아랍 문화', subjectType: '융합 선택' },
      { group: '제2외국어', subject: '베트남어', subjectType: '일반 선택' },
      { group: '제2외국어', subject: '베트남어 회화', subjectType: '진로 선택' },
      { group: '제2외국어', subject: '심화 베트남어', subjectType: '진로 선택' },
      { group: '제2외국어', subject: '베트남 문화', subjectType: '융합 선택' },

      // 한문 (3)
      { group: '한문', subject: '한문', subjectType: '일반 선택' },
      { group: '한문', subject: '한문 고전 읽기', subjectType: '진로 선택' },
      { group: '한문', subject: '언어생활과 한자', subjectType: '융합 선택' },

      // 교양 (10)
      { group: '교양', subject: '진로와 직업', subjectType: '일반 선택' },
      { group: '교양', subject: '생태와 환경', subjectType: '일반 선택' },
      { group: '교양', subject: '인간과 철학', subjectType: '진로 선택' },
      { group: '교양', subject: '논리와 사고', subjectType: '진로 선택' },
      { group: '교양', subject: '인간과 심리', subjectType: '진로 선택' },
      { group: '교양', subject: '교육의 이해', subjectType: '진로 선택' },
      { group: '교양', subject: '삶과 종교', subjectType: '진로 선택' },
      { group: '교양', subject: '보건', subjectType: '진로 선택' },
      { group: '교양', subject: '인간과 경제활동', subjectType: '융합 선택' },
      { group: '교양', subject: '논술', subjectType: '융합 선택' }
    ];

    const CUSTOM_MASTER_STORAGE_KEY = 'sg_custom_master_subjects';
    function getCustomMasterSubjects() {
      if (Array.isArray(MultiState?.customMasterSubjects) && MultiState.customMasterSubjects.length > 0) {
        return MultiState.customMasterSubjects;
      }
      try {
        const raw = localStorage.getItem(CUSTOM_MASTER_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            if (MultiState) MultiState.customMasterSubjects = parsed;
            return parsed;
          }
        }
      } catch (e) {}
      if (MultiState && !Array.isArray(MultiState.customMasterSubjects)) MultiState.customMasterSubjects = [];
      return MultiState?.customMasterSubjects || [];
    }
    function saveCustomMasterSubjects(list) {
      if (MultiState) MultiState.customMasterSubjects = list;
      try { localStorage.setItem(CUSTOM_MASTER_STORAGE_KEY, JSON.stringify(list)); } catch (e) {}
      if (typeof saveMultiStateToStorage === 'function') {
        try { saveMultiStateToStorage(); } catch (e) {}
      }
    }

    // 2022 개정 교육과정 192개 선택과목 PDF 마스터에서 과목의 교과군(국어, 수학, 영어, 사회, 과학 등) 조회
    function getDefault2022GroupForSubject(subjectName) {
      if (!subjectName || typeof DEFAULT_2022_ELECTIVE_MASTER === 'undefined') return null;
      const raw = String(subjectName).trim();
      const clean = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(raw) : raw.replace(/[\(\[].*?[\)\]]/g, '').trim();
      const norm = (typeof normalizeSubject === 'function') ? normalizeSubject(clean) : clean.replace(/\s+/g, '');

      for (const item of getCustomMasterSubjects()) {
        if (item.subject === raw || item.subject === clean) return item.group;
        const itemNorm = (typeof normalizeSubject === 'function') ? normalizeSubject(item.subject) : item.subject.replace(/\s+/g, '');
        if (itemNorm === norm) return item.group;
      }

      if (/^공통국어[12ⅠⅡ]?$/.test(norm)) return '국어';
      if (/^공통수학[12ⅠⅡ]?$/.test(norm)) return '수학';
      if (/^공통영어[12ⅠⅡ]?$/.test(norm)) return '영어';
      if (/^통합사회[12ⅠⅡ]?$/.test(norm)) return '사회';
      if (/^(통합과학|과학탐구실험)[12ⅠⅡ]?$/.test(norm)) return '과학';

      for (const item of DEFAULT_2022_ELECTIVE_MASTER) {
        if (item.subject === raw || item.subject === clean) return item.group;
        const itemNorm = (typeof normalizeSubject === 'function') ? normalizeSubject(item.subject) : item.subject.replace(/\s+/g, '');
        if (itemNorm === norm) return item.group;
      }
      return null;
    }
    window.getDefault2022GroupForSubject = getDefault2022GroupForSubject;

    function getDefault2022SubjectTypeForSubject(subjectName) {
      if (!subjectName) return null;
      const raw = String(subjectName).trim();
      const clean = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(raw) : raw.replace(/[\(\[].*?[\)\]]/g, '').trim();
      const norm = (typeof normalizeSubject === 'function') ? normalizeSubject(clean) : clean.replace(/\s+/g, '');

      for (const item of getCustomMasterSubjects()) {
        if (item.subject === raw || item.subject === clean) return item.subjectType || '일반 선택';
        const itemNorm = (typeof normalizeSubject === 'function') ? normalizeSubject(item.subject) : item.subject.replace(/\s+/g, '');
        if (itemNorm === norm) return item.subjectType || '일반 선택';
      }

      if (/^(공통국어|공통수학|공통영어|통합사회|통합과학|과학탐구실험|한국사)[12ⅠⅡ]?$/.test(norm)) return '공통';

      if (typeof DEFAULT_2022_ELECTIVE_MASTER !== 'undefined') {
        for (const item of DEFAULT_2022_ELECTIVE_MASTER) {
          if (item.subject === raw || item.subject === clean) return item.subjectType || '일반 선택';
          const itemNorm = (typeof normalizeSubject === 'function') ? normalizeSubject(item.subject) : item.subject.replace(/\s+/g, '');
          if (itemNorm === norm) return item.subjectType || '일반 선택';
        }
      }
      return null;
    }
    window.getDefault2022SubjectTypeForSubject = getDefault2022SubjectTypeForSubject;

    function getSubjectTypeForStep3(subjectName, grade, sDataObj) {
      const sData = sDataObj || getStep3Data();
      const raw = String(subjectName || '').trim();
      const clean = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(raw) : raw;
      const norm = (typeof normalizeSubject === 'function') ? normalizeSubject(clean) : clean.replace(/\s+/g, '');
      const typesMap = sData?.subjectTypes || {};
      if (grade && typesMap[`${grade}::${raw}`]) return typesMap[`${grade}::${raw}`];
      if (grade && typesMap[`${grade}::${clean}`]) return typesMap[`${grade}::${clean}`];
      if (typesMap[raw]) return typesMap[raw];
      if (typesMap[clean]) return typesMap[clean];
      if (typesMap[norm]) return typesMap[norm];
      const neisInfo = (typeof getSubjectNeisInfo === 'function') ? getSubjectNeisInfo(raw, grade) : null;
      if (neisInfo?.subjectType) return neisInfo.subjectType;
      return getDefault2022SubjectTypeForSubject(raw) || '';
    }
    window.getSubjectTypeForStep3 = getSubjectTypeForStep3;

    function applyDefault2022ElectiveMappings(data) {
      if (!data || !Array.isArray(data.categories) || data.categories.length === 0) return;
      if (!data.mappings) data.mappings = {};
      if (!data.explicitlyUnmapped) data.explicitlyUnmapped = {};

      const cats = data.categories;
      const findTargetCat = (groupName) => {
        if (groupName === '국어') return cats.find(c => !isCombinedKorEngMathExactName(c.name) && (c.name === '국어' || c.name.includes('국어')));
        if (groupName === '수학') return cats.find(c => !isCombinedKorEngMathExactName(c.name) && (c.name === '수학' || c.name.includes('수학')));
        if (groupName === '영어') return cats.find(c => !isCombinedKorEngMathExactName(c.name) && (c.name === '영어' || c.name.includes('영어')));
        if (groupName === '사회') return cats.find(c => c.name.includes('사회'));
        if (groupName === '과학') return cats.find(c => c.name.includes('과학'));
        if (groupName === '체육') return cats.find(c => c.name.includes('체육'));
        if (groupName === '예술') return cats.find(c => c.name.includes('예술'));
        // 기술·가정, 정보, 제2외국어, 한문, 교양 (개별 교과군 정확 매칭 최우선)
        const normG = groupName.replace(/[\s·]/g, '');
        return cats.find(c => !isCombinedLifeLiberalExactName(c.name) && String(c.name || '').replace(/[\s·]/g, '') === normG)
          || cats.find(c => !isCombinedLifeLiberalExactName(c.name) && c.name.includes(groupName))
          || cats.find(c => !isCombinedLifeLiberalExactName(c.name) && (c.name.includes('생활') || c.name.includes('교양') || c.name.includes('기술') || c.name.includes('정보') || c.name.includes('제2외국어')));
      };

      const extraMasterItems = [
        { group: '국어', subject: '공통국어1', subjectType: '공통' },
        { group: '국어', subject: '공통국어2', subjectType: '공통' },
        { group: '수학', subject: '공통수학1', subjectType: '공통' },
        { group: '수학', subject: '공통수학2', subjectType: '공통' },
        { group: '영어', subject: '공통영어1', subjectType: '공통' },
        { group: '영어', subject: '공통영어2', subjectType: '공통' },
        { group: '사회', subject: '통합사회1', subjectType: '공통' },
        { group: '사회', subject: '통합사회2', subjectType: '공통' },
        { group: '과학', subject: '통합과학1', subjectType: '공통' },
        { group: '과학', subject: '통합과학2', subjectType: '공통' },
        { group: '과학', subject: '과학탐구실험1', subjectType: '공통' },
        { group: '과학', subject: '과학탐구실험2', subjectType: '공통' }
      ];

      [...DEFAULT_2022_ELECTIVE_MASTER, ...extraMasterItems, ...getCustomMasterSubjects()].forEach(item => {
        const subj = item.subject;
        const norm = (typeof normalizeSubject === 'function') ? normalizeSubject(subj) : subj.replace(/\s+/g, '');
        // 사용자가 명시적으로 제외한 과목이거나 이미 배정된 과목이면 건드리지 않음
        if (data.explicitlyUnmapped[subj] || data.explicitlyUnmapped[norm]) return;
        if (data.mappings[subj] || data.mappings[norm]) return;

        const targetCat = findTargetCat(item.group);
        if (targetCat) {
          data.mappings[subj] = targetCat.id;
          data.mappings[norm] = targetCat.id;
        }
      });
    }

    function formatStep3RuleDesc(cat) {
      if (!cat) return '';
      const gStr = cat.targetGrade === '전체' ? '2·3학년 전체' : cat.targetGrade;
      const semStr = cat.targetSemester === '1' ? '1학기' : (cat.targetSemester === '2' ? '2학기' : '연간');
      let ruleStr = '';
      const minC = cat.minCredits ?? cat.minCount ?? 0;
      const maxC = cat.maxCredits ?? cat.maxCount ?? 0;
      if (cat.ruleType === 'none') ruleStr = '조건 없음';
      else if (cat.ruleType === 'min') ruleStr = `${minC}개 이상`;
      else if (cat.ruleType === 'max') ruleStr = `${maxC}개 이하`;
      else if (cat.ruleType === 'range') ruleStr = `${minC}~${maxC}개`;
      else if (cat.ruleType === 'exact') ruleStr = `${cat.exactCount ?? cat.exactCredits ?? 0}개`;
      return `[${gStr} ${semStr}] ${ruleStr}`;
    }

    // 교과목의 학점(시수) 조회 헬퍼 (편성표, NEIS, 1단계 사전데이터 연계)
    function getStep3SubjectCredit(subjectName, grade) {
      if (!subjectName) return 4;
      const normTarget = (typeof normalizeSubject === 'function') ? normalizeSubject(subjectName) : subjectName.replace(/\s+/g, '');

      // 1) 편제표 및 3단계 과목 캐시에서 조회
      const allSubjs = (typeof getAllCurriculumSubjectsForStep3 === 'function') ? getAllCurriculumSubjectsForStep3() : [];
      for (const cs of allSubjs) {
        if (!cs || !cs.subject) continue;
        const normCs = (typeof normalizeSubject === 'function') ? normalizeSubject(cs.subject) : cs.subject.replace(/\s+/g, '');
        if (normCs === normTarget) {
          const cr = Number(cs.hours || cs.credit);
          if (cr > 0) return cr;
        }
      }

      // 2) NEIS 편성표에서 시수/학점 조회
      const acadYear = MultiState?.activeAcademicYear || '2027학년도';
      const neisCurricMap = MultiState?.neisCurriculumsByAcademicYear?.[acadYear] || {};
      const neisEntries = Object.values(neisCurricMap);
      if (AppState?.neisCurriculum) neisEntries.push(AppState.neisCurriculum);

      for (const parsed of neisEntries) {
        if (!parsed || !Array.isArray(parsed.subjects)) continue;
        for (const s of parsed.subjects) {
          if (!s || !s.subject) continue;
          const normS = (typeof normalizeSubject === 'function') ? normalizeSubject(s.subject) : s.subject.replace(/\s+/g, '');
          if (normS === normTarget) {
            const cr = Number(s.hours || s.credit);
            if (cr > 0) return cr;
          }
        }
      }

      // 3) 사전 데이터(이수현황)에서 단위수/학점 조회
      for (const g of ['2학년', '3학년', '1학년']) {
        const priorData = (typeof getPriorDataForGrade === 'function') ? getPriorDataForGrade(g) : null;
        if (priorData?.courseDetails) {
          for (const cd of priorData.courseDetails) {
            const normCd = (typeof normalizeSubject === 'function') ? normalizeSubject(cd.subject) : cd.subject.replace(/\s+/g, '');
            if (normCd === normTarget) {
              const cr = Number(cd.credit);
              if (cr > 0) return cr;
            }
          }
        }
      }

      return 4; // 기본 4학점 (고교 선택과목 표준)
    }
    window.getStep3SubjectCredit = getStep3SubjectCredit;

    // 사전 데이터 학생 매칭 유연화 헬퍼 (반/번호가 변경되어도 성명으로 정확히 매칭 및 동명이인 감지)
    function findMatchingPriorStudent(priorStudents, cNum, sNum, sName) {
      if (!Array.isArray(priorStudents) || priorStudents.length === 0 || !sName) return null;
      const cleanSName = sName.trim();

      // 사전 데이터 내 동일 성명 학생 수 확인 (동명이인 판별)
      const nameMatches = priorStudents.filter(p => (p.name || '').trim() === cleanSName);
      const isDuplicateName = nameMatches.length > 1;

      // 1순위: 반 + 번호 + 성명 모두 일치
      let match = priorStudents.find(p => {
        const pcMatch = (parseInt(String(p.classNum || '').replace(/[^0-9]/g, ''), 10) || 0) === (parseInt(cNum, 10) || 0);
        const pnMatch = (parseInt(String(p.studentNum || '').replace(/[^0-9]/g, ''), 10) || 0) === (parseInt(sNum, 10) || 0);
        return pcMatch && pnMatch && (p.name || '').trim() === cleanSName;
      });
      if (match) {
        return { ...match, isDuplicateName: isDuplicateName && nameMatches.length > 1 && !match };
      }

      // 2순위: 반 + 성명 일치 (번호 오기재 대비)
      match = priorStudents.find(p => {
        const pcMatch = (parseInt(String(p.classNum || '').replace(/[^0-9]/g, ''), 10) || 0) === (parseInt(cNum, 10) || 0);
        return pcMatch && (p.name || '').trim() === cleanSName;
      });
      if (match) {
        return { ...match, isDuplicateName: false };
      }

      // 3순위: 성명 일치
      if (nameMatches.length === 1) {
        // 전교(해당 학년)에 해당 이름이 오직 1명뿐인 경우: 반/번호가 바뀌어도 100% 안전하게 자동 매칭!
        return { ...nameMatches[0], isDuplicateName: false };
      } else if (nameMatches.length > 1) {
        // ⚠️ 동명이인이 2명 이상인 경우: 번호 일치자 우선 대조하되 동명이인 안내 플래그 부여
        const numMatch = nameMatches.find(p => String(p.studentNum || '').replace(/[^0-9]/g, '') === sNum);
        const selected = numMatch || nameMatches[0];
        return { ...selected, isDuplicateName: true, duplicateCandidates: nameMatches };
      }

      return null;
    }
    window.findMatchingPriorStudent = findMatchingPriorStudent;

    function getSubjectCategory(subject, grade) {
      if (!subject) return null;
      const sData = getStep3Data();
      const mappings = sData.mappings || {};
      const explicitlyUnmapped = sData.explicitlyUnmapped || {};
      const rawSubjStr = String(subject).trim();
      const cleanSubj = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(rawSubjStr) : rawSubjStr.replace(/[\(\[].*?[\)\]]/g, '').trim();
      const normCleanSubj = (typeof normalizeSubject === 'function') ? normalizeSubject(cleanSubj) : cleanSubj.replace(/\s+/g, '');

      // 0. 사용자가 명시적으로 '제외(미지정)' 처리한 과목이면 자동 매칭/타학년 폴백을 타지 않고 즉시 null 반환
      if (grade) {
        if (explicitlyUnmapped[`${grade}::${rawSubjStr}`] || explicitlyUnmapped[`${grade}::${cleanSubj}`] || explicitlyUnmapped[`${grade}::${normCleanSubj}`]) {
          return null;
        }
      } else {
        if (explicitlyUnmapped[rawSubjStr] || explicitlyUnmapped[cleanSubj] || explicitlyUnmapped[normCleanSubj]) {
          return null;
        }
      }

      // 1. 요청된 학년 접두어 포함 정확 일치 (예: '2학년::문학', '3학년::문학', '1·2학년::국어')
      if (grade) {
        if (mappings[`${grade}::${cleanSubj}`]) return mappings[`${grade}::${cleanSubj}`];
        if (mappings[`${grade}::${rawSubjStr}`]) return mappings[`${grade}::${rawSubjStr}`];
      }

      // 2. 다른 학년 접두어에 매핑되어 있는 경우라도 동일 과목명이면 교과군 인식
      for (const k in mappings) {
        if (k.includes('::')) {
          const parts = k.split('::');
          if (parts[1] === cleanSubj || parts[1] === rawSubjStr) {
            return mappings[k];
          }
        }
      }

      // 3. 기본 과목명 직접 일치 (예: '문학', '국어', '한국사', '통합과학')
      if (mappings[cleanSubj]) return mappings[cleanSubj];
      if (mappings[rawSubjStr]) return mappings[rawSubjStr];

      // 4. 정규화 키 비교 (띄어쓰기, 로마숫자, 특수문자 무시)
      const normClean = (typeof normalizeSubject === 'function') ? normalizeSubject(cleanSubj) : cleanSubj.replace(/\s+/g, '');
      for (const k in mappings) {
        const targetSubj = k.includes('::') ? k.split('::')[1] : k;
        const targetNorm = (typeof normalizeSubject === 'function') ? normalizeSubject(targetSubj) : targetSubj.replace(/\s+/g, '');
        if (targetNorm === normClean) {
          return mappings[k];
        }
      }

      // 5. [신규] 숫자 및 로마자 접미사 정규화 매칭 (예: '통합과학1' -> '통합과학', '화학I' -> '화학')
      const baseClean = cleanSubj.replace(/[\s\dⅠⅡⅢⅣⅤI|V|X]+$/g, '').trim();
      if (baseClean && baseClean !== cleanSubj) {
        if (grade && mappings[`${grade}::${baseClean}`]) return mappings[`${grade}::${baseClean}`];
        if (mappings[baseClean]) return mappings[baseClean];

        const baseNorm = (typeof normalizeSubject === 'function') ? normalizeSubject(baseClean) : baseClean.replace(/\s+/g, '');
        for (const k in mappings) {
          const targetSubj = k.includes('::') ? k.split('::')[1] : k;
          const targetBase = targetSubj.replace(/[\s\dⅠⅡⅢⅣⅤI|V|X]+$/g, '').trim();
          const targetBaseNorm = (typeof normalizeSubject === 'function') ? normalizeSubject(targetBase) : targetBase.replace(/\s+/g, '');
          if (targetBaseNorm === baseNorm) {
            return mappings[k];
          }
        }
      }

      // 6. 교육과정 편제표(NEIS) 교과(군) 정보 탐색 (단, PDF 192개 마스터 값이 우선)
      const categories = sData.categories || [];
      const pdfGroup = getDefault2022GroupForSubject(cleanSubj) || getDefault2022GroupForSubject(rawSubjStr);
      if (pdfGroup) {
        const matchedCat = categories.find(c => {
          const cName = String(c.name || '').trim();
          if (isCombinedKorEngMathExactName(cName) || isCombinedLifeLiberalExactName(cName)) return false;
          if (pdfGroup === '국어') return cName === '국어' || cName.includes('국어');
          if (pdfGroup === '수학') return cName === '수학' || cName.includes('수학');
          if (pdfGroup === '영어') return cName === '영어' || cName.includes('영어');
          if (pdfGroup === '사회') return cName.includes('사회');
          if (pdfGroup === '과학') return cName.includes('과학');
          if (pdfGroup === '체육') return cName.includes('체육');
          if (pdfGroup === '예술') return cName.includes('예술');
          return cName.includes(pdfGroup);
        });
        if (matchedCat) return matchedCat.id;
      }

      const neisInfo = (typeof getSubjectNeisInfo === 'function') 
        ? (getSubjectNeisInfo(cleanSubj, grade) || getSubjectNeisInfo(baseClean, grade)) 
        : null;
      if (neisInfo && neisInfo.category && neisInfo.category !== '미지정' && neisInfo.category !== '교과') {
        const neisCatName = String(neisInfo.category).trim();
        const matchedCat = categories.find(c => {
          const cName = String(c.name || '').trim();
          return cName === neisCatName || cName.replace(/\s+/g, '') === `${neisCatName}교과군` || cName.includes(neisCatName);
        });
        if (matchedCat) return matchedCat.id;
      }

      return null;
    }

    function getStep3StudentsData() {
      if (MultiState.activeGrade !== '전체' && typeof syncCurrentToMulti === 'function') {
        syncCurrentToMulti();
      }
      const acadData = (typeof getAcadData === 'function') ? getAcadData() : {};
      const y = MultiState?.activeYear;
      const currAY = MultiState?.activeAcademicYear || '2027학년도';
      const dateList = (MultiState?.datesByAcademicYear && MultiState.datesByAcademicYear[currAY]) || MultiState?.yearsList || [];

      // 2학년 학생 데이터 (현재 탭 우선, 다른 날짜 탭 상속)
      let g2List = [];
      if (MultiState.activeGrade === '2학년' && AppState.students && Array.isArray(AppState.students)) {
        g2List = AppState.students;
      } else if (acadData[y]?.['2학년']?.students && acadData[y]['2학년'].students.length > 0) {
        g2List = acadData[y]['2학년'].students;
      } else if (!acadData[y]?.['2학년']?._cleared) {
        for (const otherDate of dateList) {
          if (acadData[otherDate]?.['2학년']?.students?.length > 0) {
            g2List = acadData[otherDate]['2학년'].students;
            break;
          }
        }
      }

      // 3학년 학생 데이터 (현재 탭 우선, 다른 날짜 탭 상속)
      let g3List = [];
      if (MultiState.activeGrade === '3학년' && AppState.students && Array.isArray(AppState.students)) {
        g3List = AppState.students;
      } else if (acadData[y]?.['3학년']?.students && acadData[y]['3학년'].students.length > 0) {
        g3List = acadData[y]['3학년'].students;
      } else if (!acadData[y]?.['3학년']?._cleared) {
        for (const otherDate of dateList) {
          if (acadData[otherDate]?.['3학년']?.students?.length > 0) {
            g3List = acadData[otherDate]['3학년'].students;
            break;
          }
        }
      }

      const grade2Students = JSON.parse(JSON.stringify(g2List || []));
      const grade3Students = JSON.parse(JSON.stringify(g3List || []));

      // 각 학년 레이블을 엄격하게 적용 및 1단계 폐강·2단계 삭제 과목 제외
      grade2Students.forEach(st => { st.grade = '2학년'; });
      grade3Students.forEach(st => { st.grade = '3학년'; });
      filterStudentChoicesByStep2(grade2Students, '2학년');
      filterStudentChoicesByStep2(grade3Students, '3학년');

      return { grade2Students, grade3Students };
    }

    // 2단계(그룹핑)에서 삭제되거나 1단계에서 폐강된 과목을 교과 이수 점검 대상에서 제외하는 헬퍼
    function filterStudentChoicesByStep2(studentsList, gradeLabel, sourceBucket = null) {
      if (!Array.isArray(studentsList) || studentsList.length === 0) return studentsList;
      const acadData = (typeof getAcadData === 'function') ? getAcadData() : {};
      const y = MultiState?.activeYear;
      const currAY = MultiState?.activeAcademicYear || '2027학년도';
      const dateList = (MultiState?.datesByAcademicYear && MultiState.datesByAcademicYear[currAY]) || MultiState?.yearsList || [];

      let bucket = sourceBucket;
      if (!bucket) {
        if (MultiState.activeGrade === gradeLabel && typeof AppState !== 'undefined' && AppState) {
          bucket = AppState;
        } else if (acadData[y]?.[gradeLabel]) {
          bucket = acadData[y][gradeLabel];
        } else {
          for (const otherDate of dateList) {
            if (acadData[otherDate]?.[gradeLabel]?.students?.length > 0) {
              bucket = acadData[otherDate][gradeLabel];
              break;
            }
          }
        }
      }
      if (!bucket) return studentsList;

      const normFn = (s) => {
        const base = String(s || '').replace(/-[A-Z]$/, '').trim();
        return (typeof normalizeSubject === 'function') ? normalizeSubject(base) : base;
      };

      const buildActiveFilter = (sem) => {
        const closedSet = new Set((bucket.closedSubjects?.[sem] || []).map(normFn).filter(Boolean));
        const plan = (bucket.currentPlans && bucket.currentPlans[sem])
          || (bucket.currentPlan && Number(bucket.currentPlan.semester) === sem ? bucket.currentPlan : null);
        const hasStep2Plan = Boolean(
          plan && Array.isArray(plan.groups) && plan.groups.length > 0 && plan.groups.some(g => Array.isArray(g) && g.length > 0)
        );
        const activeInPlanSet = hasStep2Plan
          ? new Set(plan.groups.flat().map(normFn).filter(Boolean))
          : null;

        return (arr) => {
          if (!Array.isArray(arr)) return [];
          return arr.filter(subj => {
            const norm = normFn(subj);
            if (!norm) return false;
            if (closedSet.has(norm)) return false;
            if (activeInPlanSet && !activeInPlanSet.has(norm)) return false;
            return true;
          });
        };
      };

      const filterSem1 = buildActiveFilter(1);
      const filterSem2 = buildActiveFilter(2);

      studentsList.forEach(st => {
        if (!st) return;
        st.sem1 = filterSem1(st.sem1);
        st.sem2 = filterSem2(st.sem2);
      });
      return studentsList;
    }

    function getPriorDataForGrade(grade) {
      const y = MultiState?.activeYear;
      const acadData = (typeof getAcadData === 'function') ? getAcadData() : {};
      if (MultiState.activeGrade === grade && AppState.priorData && Array.isArray(AppState.priorData.students) && AppState.priorData.students.length > 0) {
        return AppState.priorData;
      }
      if (acadData[y]?.[grade]?.priorData?.students?.length > 0) {
        return acadData[y][grade].priorData;
      }
      const currAY = MultiState.activeAcademicYear || '2027학년도';
      const dateList = (MultiState.datesByAcademicYear && MultiState.datesByAcademicYear[currAY]) || MultiState.yearsList || [];
      for (const otherDate of dateList) {
        if (acadData[otherDate]?.[grade]?.priorData?.students?.length > 0) {
          return acadData[otherDate][grade].priorData;
        }
      }
      return null;
    }

    function getCrossCheckDuplicatesForGrade(grade) {
      const y = MultiState?.activeYear;
      const acadData = (typeof getAcadData === 'function') ? getAcadData() : {};
      if (MultiState.activeGrade === grade && AppState.crossCheckResult && Array.isArray(AppState.crossCheckResult.duplicateEnrollments) && AppState.crossCheckResult.duplicateEnrollments.length > 0) {
        return AppState.crossCheckResult.duplicateEnrollments;
      }
      if (acadData[y]?.[grade]?.crossCheckResult?.duplicateEnrollments?.length > 0) {
        return acadData[y][grade].crossCheckResult.duplicateEnrollments;
      }
      const currAY = MultiState.activeAcademicYear || '2027학년도';
      const dateList = (MultiState.datesByAcademicYear && MultiState.datesByAcademicYear[currAY]) || MultiState.yearsList || [];
      for (const otherDate of dateList) {
        if (acadData[otherDate]?.[grade]?.crossCheckResult?.duplicateEnrollments?.length > 0) {
          return acadData[otherDate][grade].crossCheckResult.duplicateEnrollments;
        }
      }
      return null;
    }

    function detectStudentDuplicates(st, priorData, crossCheckDuplicates, targetGradeNum) {
      if (!st) return [];
      const cNum = String(st.classNum || '').replace(/[^0-9]/g, '');
      const sNum = String(st.studentNum || '').replace(/[^0-9]/g, '');
      const sName = (st.name || '').trim();

      // 1단계와 100% 동일한 실시간 중복 탐지 로직 수행 (과목 관리 수정사항 즉시 반영 보장)
      const sGradeNum = (st.grade ? String(st.grade).replace(/[^0-9]/g, '') : '') || targetGradeNum || '3';
      const dupList = [];
      const seenNormsThisStudent = new Set();

      const sem1Norms = (st.sem1 || []).map(s => ({ raw: s, norm: (typeof normalizeSubject === 'function') ? normalizeSubject(s) : String(s).trim() })).filter(x => x.norm);
      const sem2Norms = (st.sem2 || []).map(s => ({ raw: s, norm: (typeof normalizeSubject === 'function') ? normalizeSubject(s) : String(s).trim() })).filter(x => x.norm);

      // A-1. 1학기 내 동일 과목 2회 이상 중복 선택
      const sem1CountMap = {};
      sem1Norms.forEach(({ raw, norm }) => {
        sem1CountMap[norm] = (sem1CountMap[norm] || 0) + 1;
      });
      Object.entries(sem1CountMap).forEach(([norm, count]) => {
        if (count > 1) {
          const matchedRaw = sem1Norms.find(x => x.norm === norm)?.raw || norm;
          dupList.push({
            subject: matchedRaw,
            normalized: norm,
            gradeNum: sGradeNum,
            semester: 1,
            sourceType: 'current_same_sem',
            sourceLabel: `현재 학년 1학기 내 중복(${count}회)`
          });
        }
      });

      // A-2. 2학기 내 동일 과목 2회 이상 중복 선택
      const sem2CountMap = {};
      sem2Norms.forEach(({ raw, norm }) => {
        sem2CountMap[norm] = (sem2CountMap[norm] || 0) + 1;
      });
      Object.entries(sem2CountMap).forEach(([norm, count]) => {
        if (count > 1) {
          const matchedRaw = sem2Norms.find(x => x.norm === norm)?.raw || norm;
          dupList.push({
            subject: matchedRaw,
            normalized: norm,
            gradeNum: sGradeNum,
            semester: 2,
            sourceType: 'current_same_sem',
            sourceLabel: `현재 학년 2학기 내 중복(${count}회)`
          });
        }
      });

      // A-3. 1학기 ↔ 2학기 간 동일 과목 중복 신청 (현재 학년 1·2학기 중복)
      sem1Norms.forEach(({ raw: raw1, norm: norm1 }) => {
        const inSem2 = sem2Norms.find(x => x.norm === norm1);
        if (inSem2) {
          const dupKey = `cross_sem_${norm1}`;
          if (!seenNormsThisStudent.has(dupKey)) {
            seenNormsThisStudent.add(dupKey);
            dupList.push({
              subject: raw1,
              normalized: norm1,
              gradeNum: sGradeNum,
              semester: 1,
              sourceType: 'current_cross_sem',
              sourceLabel: `현재 학년 1·2학기 중복`
            });
            dupList.push({
              subject: inSem2.raw,
              normalized: norm1,
              gradeNum: sGradeNum,
              semester: 2,
              sourceType: 'current_cross_sem',
              sourceLabel: `현재 학년 1·2학기 중복`
            });
          }
        }
      });

      // B. 이전 학년 기이수 과목과 중복 대조 (사전 등록된 NEIS 명부 - 성명 기반 유연 매칭 지원)
      if (priorData && Array.isArray(priorData.students) && priorData.students.length > 0) {
        const priorSt = (typeof findMatchingPriorStudent === 'function')
          ? findMatchingPriorStudent(priorData.students, cNum, sNum, sName)
          : priorData.students.find(p => (p.name || '').trim() === sName);

        if (priorSt) {
          const priorHas = (subj) => {
            const norm = (typeof normalizeSubject === 'function') ? normalizeSubject(subj) : String(subj).trim();
            if (!norm) return false;
            if (Array.isArray(priorSt.subjects)) {
              return priorSt.subjects.some(ps => (typeof normalizeSubject === 'function' ? normalizeSubject(ps) : ps) === norm);
            }
            if (priorSt.subjects && typeof priorSt.subjects.has === 'function') {
              return priorSt.subjects.has(norm);
            }
            return false;
          };

          (st.sem1 || []).forEach(subj => {
            if (priorHas(subj)) {
              const norm = (typeof normalizeSubject === 'function') ? normalizeSubject(subj) : subj;
              const dupKey = `prior_1_${norm}`;
              if (!seenNormsThisStudent.has(dupKey)) {
                seenNormsThisStudent.add(dupKey);
                dupList.push({
                  subject: subj,
                  normalized: norm,
                  gradeNum: sGradeNum,
                  semester: 1,
                  sourceType: 'prior_grade',
                  sourceLabel: `이전 학년 기이수 중복`
                });
              }
            }
          });

          (st.sem2 || []).forEach(subj => {
            if (priorHas(subj)) {
              const norm = (typeof normalizeSubject === 'function') ? normalizeSubject(subj) : subj;
              const dupKey = `prior_2_${norm}`;
              if (!seenNormsThisStudent.has(dupKey)) {
                seenNormsThisStudent.add(dupKey);
                dupList.push({
                  subject: subj,
                  normalized: norm,
                  gradeNum: sGradeNum,
                  semester: 2,
                  sourceType: 'prior_grade',
                  sourceLabel: `이전 학년 기이수 중복`
                });
              }
            }
          });
        }
      }

      return dupList;
    }

    function isValidStep3SubjectName(name) {
      const s = String(name || '').trim();
      if (!s) return false;
      if (/^[A-Za-z]$/.test(s)) return false; // 성취도/그룹 코드(A, B, C...) 제외
      if (/^[\d\s.,\/~%-]+$/.test(s)) return false;
      if (!/[가-힣a-zA-Z]/.test(s)) return false;
      return true;
    }

    function getAllCurriculumSubjectsForStep3() {
      const acadYear = MultiState?.activeAcademicYear || '2027학년도';
      const curriculum = (typeof getAllGradesCurriculum === 'function') ? getAllGradesCurriculum() : [];
      const map = new Map();

      // 1) 전체 시수종합 편제표 과목 수집 (선택 + 공통/지정 과목 모두 포함)
      curriculum.forEach(item => {
        if (!item || !item.subject) return;
        if (item.id && String(item.id).startsWith('step3_supp_')) return;

        const grade = item.grade || '2학년';
        const sem = item.semester || 1;
        const subj = item.subject.trim();
        const key = `${grade}::${sem}학기::${subj}`;
        if (!map.has(key)) {
          const neisInfo = getSubjectNeisInfo(subj, grade);
          const isCommon = item.subjectType === '공통' || neisInfo?.subjectType === '공통' || neisInfo?.isCommon || (typeof isSubjectExcludedFromValidation === 'function' && isSubjectExcludedFromValidation(subj, grade));
          map.set(key, {
            ...item,
            subject: subj,
            category: item.category || (isCommon ? '학교지정' : '학생선택'),
            subjectType: item.subjectType || neisInfo?.subjectType || (isCommon ? '공통' : '일반 선택'),
            source: 'curriculum'
          });
        }
      });

      // 2) NEIS 입학생 3개년 교육과정 편성표 과목 수집 (1학년 공통과목 포함 1·2·3학년 전체 과목)
      const neisCurricMap = MultiState?.neisCurriculumsByAcademicYear?.[acadYear] || {};
      const neisEntries = Object.values(neisCurricMap);
      if (AppState?.neisCurriculum) neisEntries.push(AppState.neisCurriculum);

      neisEntries.forEach(parsed => {
        if (!parsed || !Array.isArray(parsed.subjects)) return;
        parsed.subjects.forEach(s => {
          if (!s || !s.subject) return;
          const gradeStr = s.gradeStr || `${s.grade}학년`;
          const sem = Number(s.semester) || 1;
          const subj = s.subject.trim();
          if (!/[가-힣a-zA-Z]/.test(subj) || /^\d+(\.\d+)?\s*[\/~-]\s*\d+(\.\d+)?/.test(subj)) return;
          const key = `${gradeStr}::${sem}학기::${subj}`;
          if (!map.has(key)) {
            const isCommon = s.subjectType === '공통' || s.isCommon || s.grade === 1 || s.type === '학교지정' || (typeof isSubjectExcludedFromValidation === 'function' && isSubjectExcludedFromValidation(subj, gradeStr));
            map.set(key, {
              id: `neis_${s.grade}_${sem}_${subj}`,
              grade: gradeStr,
              semester: sem,
              subject: subj,
              category: s.type || (isCommon ? '학교지정' : '학생선택'),
              subjectType: s.subjectType || (isCommon ? '공통' : '일반 선택'),
              hours: s.hours || s.credit || 0,
              teacher: '미배정',
              status: '개설',
              source: 'neisCurriculum'
            });
          }
        });
      });

      // 3) 사전 데이터(생활기록부/편성현황) 등록 과목 수집
      const priorDataG2 = (typeof getPriorDataForGrade === 'function') ? getPriorDataForGrade('2학년') : null;
      const priorDataG3 = (typeof getPriorDataForGrade === 'function') ? getPriorDataForGrade('3학년') : null;
      const priorCoursesCollected = [];

      [priorDataG2, priorDataG3].forEach(pd => {
        if (!pd) return;
        if (Array.isArray(pd.courses) && pd.courses.length > 0) {
          pd.courses.forEach(c => priorCoursesCollected.push(c));
        } else if (Array.isArray(pd.students)) {
          pd.students.forEach(st => {
            if (Array.isArray(st.courseDetails) && st.courseDetails.length > 0) {
              st.courseDetails.forEach(cd => priorCoursesCollected.push({
                subject: cd.subject,
                grade: cd.grade || (st.grade === '3학년' ? '1·2학년' : '1학년'),
                semester: cd.semester || 1,
                credit: cd.credit || 0,
                organization: cd.organization || '사전데이터',
                source: '사전데이터'
              }));
            } else if (Array.isArray(st.rawSubjects)) {
              st.rawSubjects.forEach(rs => {
                const cSubj = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(rs) : rs.trim();
                if (cSubj) {
                  priorCoursesCollected.push({
                    subject: cSubj,
                    grade: st.grade === '3학년' ? '1·2학년' : '1학년',
                    semester: 1,
                    credit: 0,
                    organization: '사전데이터',
                    source: '사전데이터'
                  });
                }
              });
            }
          });
        }
      });

      priorCoursesCollected.forEach(pItem => {
        if (!pItem || !pItem.subject) return;
        const subj = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(pItem.subject) : pItem.subject.trim();
        if (!isValidStep3SubjectName(subj)) return;

        const pGrade = pItem.grade || '기이수';
        const pSem = pItem.semester || 1;
        const key = `${pGrade}::${pSem}학기::${subj}`;

        const existingCurricSameSubj = Array.from(map.values()).some(item => (typeof getBaseSubjectName === 'function' ? getBaseSubjectName(item.subject) : item.subject.trim()) === subj);
        if (!map.has(key) && !existingCurricSameSubj) {
          const neisInfo = getSubjectNeisInfo(subj, pGrade);
          const isCommon = neisInfo?.subjectType === '공통' || neisInfo?.isCommon;
          map.set(key, {
            id: `prior_${pGrade}_${pSem}_${subj}`,
            grade: pGrade,
            semester: pSem,
            subject: subj,
            category: pItem.organization || (isCommon ? '학교지정' : '선택(사전)'),
            subjectType: neisInfo?.subjectType || (isCommon ? '공통' : '일반 선택'),
            hours: pItem.credit || 0,
            teacher: '기이수',
            status: '사전데이터',
            source: '사전데이터'
          });
        }
      });

      // 4) 수강신청 조사(학생 응답)에 있는 모든 과목 수집 (입학생 교육과정 외 과목도 배정 대기 과목 목록에 빠짐없이 배치)
      const { grade2Students, grade3Students } = getStep3StudentsData();
      [...grade2Students, ...grade3Students].forEach(st => {
        const sGrade = st.grade || '2학년';
        const addSubjFromSurvey = (subj, sem) => {
          if (!subj) return;
          const cleanSubj = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(subj) : subj.trim();
          if (!isValidStep3SubjectName(cleanSubj)) return;
          const key = `${sGrade}::${sem}학기::${cleanSubj}`;
          const existingSameSubj = Array.from(map.values()).some(item => 
            (typeof getBaseSubjectName === 'function' ? getBaseSubjectName(item.subject) : item.subject.trim()) === cleanSubj
          );
          if (!map.has(key) && !existingSameSubj) {
            const neisInfo = getSubjectNeisInfo(cleanSubj, sGrade);
            map.set(key, {
              id: `survey_${sGrade}_${sem}_${cleanSubj}`,
              grade: sGrade,
              semester: sem,
              subject: cleanSubj,
              category: '학생선택',
              subjectType: neisInfo?.subjectType || '일반 선택',
              hours: 4,
              teacher: '미배정',
              status: '설문신청',
              source: 'survey'
            });
          }
        };
        (st.sem1 || []).forEach(s => addSubjFromSurvey(s, 1));
        (st.sem2 || []).forEach(s => addSubjFromSurvey(s, 2));
      });

      // 5) 2022 개정 교육과정 192개 선택과목 기본 마스터 데이터 중 아직 풀에 없는 과목 추가
      if (typeof DEFAULT_2022_ELECTIVE_MASTER !== 'undefined' && Array.isArray(DEFAULT_2022_ELECTIVE_MASTER)) {
        const existingBaseSet = new Set(
          Array.from(map.values()).map(item => (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(item.subject) : (item.subject || '').trim())
        );
        DEFAULT_2022_ELECTIVE_MASTER.forEach((m, idx) => {
          const cleanM = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(m.subject) : m.subject.trim();
          if (!cleanM || existingBaseSet.has(cleanM)) return;
          existingBaseSet.add(cleanM);
          map.set(`master2022::${m.subject}::${idx}`, {
            id: `master2022_${idx}`,
            grade: '선택과목',
            semester: '-',
            subject: m.subject,
            category: '선택',
            subjectType: m.subjectType || '일반 선택',
            hours: 4,
            teacher: '2022교육과정',
            status: '기본등록',
            source: 'master2022'
          });
        });
      }

      return Array.from(map.values()).sort((a, b) => {
        if (a.source !== b.source) return a.source === 'curriculum' ? -1 : (a.source === 'neisCurriculum' ? 0 : 1);
        if (a.grade !== b.grade) return a.grade.localeCompare(b.grade);
        if (String(a.semester) !== String(b.semester)) return String(a.semester).localeCompare(String(b.semester));
        return (a.subject || '').localeCompare(b.subject || '', 'ko');
      });
    }

    function getStep3ValidationSummaryQuick() {
      if (window._step3LastValidationResult && window._step3LastValidationResult.totalCount > 0) {
        const needCnt = window._step3LastValidationResult.needGuidanceCount !== undefined 
          ? window._step3LastValidationResult.needGuidanceCount 
          : window._step3LastValidationResult.violatedCount;
        return {
          total: window._step3LastValidationResult.totalCount,
          violated: needCnt,
          passed: window._step3LastValidationResult.passedCount
        };
      }
      return null;
    }

        // [신규] 입학생 교육과정 편제표에서 3학년 학교지정 과목 추출
    function getGrade3DesignatedSubjectsFromCurriculum() {
      const list = [];
      const seen = new Set();
      const ay = MultiState?.activeAcademicYear || '2027학년도';
      const neisCurricMap = MultiState?.neisCurriculumsByAcademicYear?.[ay] || {};
      const neisEntries = Object.values(neisCurricMap);
      if (AppState?.neisCurriculum) neisEntries.push(AppState.neisCurriculum);

      // 1) NEIS 입학생 교육과정 편제표
      for (const parsed of neisEntries) {
        if (!parsed || !Array.isArray(parsed.subjects)) continue;
        for (const s of parsed.subjects) {
          if (!s || !s.subject) continue;
          const gNum = parseInt(String(s.grade || s.gradeStr || '0').replace(/[^0-9]/g, ''), 10);
          const isG3 = (gNum === 3 || String(s.gradeStr || '').includes('3'));
          const isDesignated = (s.type === '학교지정' || s.gubun === '학교지정' || s.isCommon || s.subjectType === '공통' || !s.electiveGroupName);

          if (isG3 && isDesignated) {
            const cleanS = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(s.subject) : s.subject;
            const sem = Number(s.semester || 1);
            const key = `${sem}::${cleanS}`;
            if (!seen.has(key)) {
              seen.add(key);
              list.push({
                subject: cleanS,
                rawSubject: s.subject,
                credit: Number(s.hours) || 4,
                semester: sem,
                uploadSem: sem,
                grade: '3학년',
                category: s.category || '',
                domain: s.domain || '',
                type: '학교지정',
                source: '입학생교육과정'
              });
            }
          }
        }
      }

      // 2) 전체 시수종합 편제표(3학년 학교지정 과목) 보완
      const curriculumAll = (typeof getAllGradesCurriculum === 'function') ? getAllGradesCurriculum() : [];
      curriculumAll.forEach(c => {
        if (!c || !c.subject) return;
        const gNum = parseInt(String(c.grade || '0').replace(/[^0-9]/g, ''), 10);
        const isG3 = (gNum === 3 || String(c.grade || '').includes('3'));
        const isDesignated = (c.category === '지정' || c.category === '학교지정' || c.type === '학교지정' || c.isCommon);

        if (isG3 && isDesignated) {
          const cleanS = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(c.subject) : c.subject;
          const sem = Number(c.semester || 1);
          const key = `${sem}::${cleanS}`;
          if (!seen.has(key)) {
            seen.add(key);
            list.push({
              subject: cleanS,
              rawSubject: c.subject,
              credit: Number(c.hours) || 4,
              semester: sem,
              uploadSem: sem,
              grade: '3학년',
              category: c.category || '',
              type: '학교지정',
              source: '입학생교육과정'
            });
          }
        }
      });

      return list;
    }
    window.getGrade3DesignatedSubjectsFromCurriculum = getGrade3DesignatedSubjectsFromCurriculum;

    function runStep3Validation(showAlert = false) {
      const sData = getStep3Data();
      const categories = sData.categories || [];
      const g3DesignatedSubjects = getGrade3DesignatedSubjectsFromCurriculum();
      const { grade3Students } = getStep3StudentsData();
      // [요구사항 반영]: 이수 검증은 오직 '3학년' 학생만 대상!
      // 기준 데이터: 1) 교과학습발달상황(1·2학년 기이수 과목) + 2) 수강신청내역(3학년 선택과목)
      let allStudents = [...grade3Students];
      if (allStudents.length === 0 && AppState.students && Array.isArray(AppState.students) && AppState.students.length > 0) {
        if (MultiState.activeGrade === '3학년' || AppState.detectedGrade === '3학년') {
          allStudents = filterStudentChoicesByStep2(
            AppState.students.map(st => ({
              ...st,
              grade: '3학년'
            })),
            '3학년'
          );
        }
      }

      const priorDataG2 = getPriorDataForGrade('2학년');
      const priorDataG3 = getPriorDataForGrade('3학년');

      // 3학년 수강신청 조사(allStudents)가 비어있는 경우 3학년 교과학습발달상황(사전데이터) 학생으로 폴백
      if (allStudents.length === 0) {
        const fallbackStudents = [];
        const seenFallbackKeys = new Set();
        const registerFallback = (st, gradeLabel) => {
          if (!st || !st.name) return;
          const cNum = String(st.classNum || '').replace(/[^0-9]/g, '');
          const sNum = String(st.studentNum || '').replace(/[^0-9]/g, '');
          const sName = (st.name || '').trim();
          const key = `${gradeLabel}::${cNum}::${sNum}::${sName}`;
          if (seenFallbackKeys.has(key)) return;
          seenFallbackKeys.add(key);

          const s1 = [];
          const s2 = [];
          (st.courseDetails || []).forEach(cd => {
            if (!cd || !cd.subject) return;
            const isSem2 = (cd.source === '학생편성현황' || Number(cd.uploadSem) === 2);
            if (isSem2) s2.push(cd.subject);
            else s1.push(cd.subject);
          });

          fallbackStudents.push({
            id: `prior_${key}`,
            name: sName,
            classNum: cNum || '1',
            studentNum: sNum || '01',
            grade: gradeLabel,
            sem1: s1,
            sem2: s2,
            isFromPriorOnly: true
          });
        };

        if (priorDataG3?.students) priorDataG3.students.forEach(st => registerFallback(st, '3학년'));
        allStudents = fallbackStudents;
      }
      const crossDupsG2 = getCrossCheckDuplicatesForGrade('2학년');
      const crossDupsG3 = getCrossCheckDuplicatesForGrade('3학년');

      // 편제표상 '지정' 및 '선택' 과목 Set 구축 ('지정' 과목은 교과군 배정 및 선택조건 검토에서 원천 제외!)
      const curriculumAll = (typeof getAllGradesCurriculum === 'function') ? getAllGradesCurriculum() : [];
      const designatedSubjNormSet = new Set();
      const electiveSubjNormSet = new Set();

      curriculumAll.forEach(c => {
        if (!c || !c.subject) return;
        const norm = (typeof normalizeSubject === 'function') ? normalizeSubject(c.subject) : String(c.subject).trim();
        if (c.category === '지정' || c.category === '학교지정') {
          if (norm) designatedSubjNormSet.add(norm);
        } else if (c.category === '선택' || c.category === '학생선택') {
          if (norm) electiveSubjNormSet.add(norm);
        }
      });

      const isDesignatedSubject = (s, candGrade = null, candSem = null, candCat = null) => {
        if (!s) return false;
        const norm = (typeof normalizeSubject === 'function') ? normalizeSubject(s) : String(s).trim();
        // 엑셀 자체의 구분/교과구분 컬럼에 '지정/공통' 표기가 있는 경우
        if (candCat && /지정|학교지정|공통과목|공통/.test(candCat)) return true;
        // 편제표상 지정 과목 Set에 등록되어 있는 경우
        if (designatedSubjNormSet.has(norm)) return true;

        // 특정 학년/학기 편제표 조건 대조
        if (candGrade || candSem) {
          const curMatch = curriculumAll.find(c => {
            const cNorm = (typeof normalizeSubject === 'function') ? normalizeSubject(c.subject) : c.subject;
            if (cNorm !== norm) return false;
            if (candGrade && !String(c.grade || '').includes(String(candGrade).replace(/[^0-9]/g, ''))) return false;
            if (candSem && Number(c.semester) !== Number(candSem)) return false;
            return true;
          });
          if (curMatch) {
            if (curMatch.category === '지정' || curMatch.category === '학교지정') return true;
            if (curMatch.category === '선택' || curMatch.category === '학생선택') return false;
          }
        }
        return false;
      };

      const isElectiveSubject = (s, candGrade = null, candSem = null, candCat = null) => {
        if (!s) return false;
        // 사용자 설정 또는 공통과목 검증 제외 체크박스 확인
        if (typeof isSubjectExcludedFromValidation === 'function' && isSubjectExcludedFromValidation(s, candGrade)) {
          return false;
        }
        // 지정 과목이면 선택 과목이 아님
        if (isDesignatedSubject(s, candGrade, candSem, candCat)) return false;

        const norm = (typeof normalizeSubject === 'function') ? normalizeSubject(s) : String(s).trim();
        // 엑셀 자체의 구분 컬럼에 '선택' 표기가 있는 경우
        if (candCat && /선택|일반선택|진로선택|융합선택/.test(candCat)) return true;
        // 편제표상 선택 과목 Set에 등록되어 있는 경우
        if (electiveSubjNormSet.has(norm)) return true;

        if (candGrade || candSem) {
          const curMatch = curriculumAll.find(c => {
            const cNorm = (typeof normalizeSubject === 'function') ? normalizeSubject(c.subject) : c.subject;
            if (cNorm !== norm) return false;
            if (candGrade && !String(c.grade || '').includes(String(candGrade).replace(/[^0-9]/g, ''))) return false;
            if (candSem && Number(c.semester) !== Number(candSem)) return false;
            return true;
          });
          if (curMatch && (curMatch.category === '선택' || curMatch.category === '학생선택')) return true;
        }

        // 요구사항: 검증 제외 모두 체크 없이 처리 (사용자가 직접 체크박스를 켠 경우에만 제외)
        return true;
      };

      const results = [];
      const catViolationCounts = {};
      categories.forEach(c => { catViolationCounts[c.id] = 0; });
      const unmappedSubjSet = new Set();

      allStudents.forEach(st => {
        try {
          const sGrade = st.grade || '2학년';
          const studentSem1 = Array.isArray(st.sem1) ? st.sem1 : [];
          const studentSem2 = Array.isArray(st.sem2) ? st.sem2 : [];
        const studentAllChoices = [...studentSem1, ...studentSem2];

        // 사전 데이터에서 해당 학생의 기이수 및 2학기 수강 과목 찾기 (3학년 탭과 2학년 탭, 현재 탭을 모두 대조하여 1·2학기 과목 완전 통합)
        const cNum = String(st.classNum || '').replace(/[^0-9]/g, '');
        const sNum = String(st.studentNum || '').replace(/[^0-9]/g, '');
        const sName = (st.name || '').trim();

        const matchedG3 = (priorDataG3 && Array.isArray(priorDataG3.students)) ? findMatchingPriorStudent(priorDataG3.students, cNum, sNum, sName) : null;
        const matchedG2 = (priorDataG2 && Array.isArray(priorDataG2.students)) ? findMatchingPriorStudent(priorDataG2.students, cNum, sNum, sName) : null;
        const matchedCur = (AppState.priorData && Array.isArray(AppState.priorData.students)) ? findMatchingPriorStudent(AppState.priorData.students, cNum, sNum, sName) : null;

        const combinedCourseDetails = [];
        const seenCourseKeys = new Set();

        const collectDetails = (cand) => {
          if (!cand) return;
          if (Array.isArray(cand.courseDetails) && cand.courseDetails.length > 0) {
            cand.courseDetails.forEach(cd => {
              if (!cd || !cd.subject) return;
              const cleanS = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(cd.subject) : cd.subject;
              const normS = cd.normSubject || (typeof normalizeSubject === 'function' ? normalizeSubject(cleanS) : cleanS);

              // 2학기 편성 데이터 (학생편성현황) vs 1학기/기이수 과목 (교과학습발달상황) 판별
              const isPlacementSem2 = (cd.source === '학생편성현황' || Number(cd.uploadSem) === 2);
              const cSem = Number(cd.semester || (isPlacementSem2 ? 2 : 1));

              // 사용자 설정에 의한 검증 제외 과목만 제외 (기이수 통합과학1 등은 정상 반영)
              if (typeof isSubjectExcludedFromValidation === 'function' && isSubjectExcludedFromValidation(cleanS, cd.grade)) {
                return;
              }

              const cKey = `${cSem}::${normS}`;
              if (!seenCourseKeys.has(cKey)) {
                seenCourseKeys.add(cKey);
                combinedCourseDetails.push({
                  ...cd,
                  subject: cleanS,
                  normSubject: normS,
                  semester: cSem,
                  uploadSem: cd.uploadSem || cSem,
                  grade: cd.grade || (st.grade === '3학년' ? '2학년' : '1학년'),
                  source: cd.source || (isPlacementSem2 ? '학생편성현황' : '교과학습발달상황')
                });
              }
            });
          } else if (Array.isArray(cand.rawSubjects) && cand.rawSubjects.length > 0) {
            cand.rawSubjects.forEach(rs => {
              const cleanS = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(rs) : rs;
              const normS = (typeof normalizeSubject === 'function') ? normalizeSubject(cleanS) : cleanS;
              if (typeof isSubjectExcludedFromValidation === 'function' && isSubjectExcludedFromValidation(cleanS)) return;

              const cKey = `1::${normS}`;
              if (!seenCourseKeys.has(cKey)) {
                seenCourseKeys.add(cKey);
                combinedCourseDetails.push({
                  subject: cleanS,
                  rawSubject: rs,
                  normSubject: normS,
                  credit: 4,
                  semester: 1,
                  uploadSem: 1,
                  grade: st.grade === '3학년' ? '2학년' : '1학년',
                  source: '교과학습발달상황'
                });
              }
            });
          }
        };

        if (st.grade === '3학년') {
          // [사용자 요구사항]:
          // 1. 교과학습발달상황에서 '2학년 1학기' 이수 과목 확인 (입학생교육과정 편제표 기준 '선택' 과목만, 공통/지정 제외)
          // 2. 학생편성현황 데이터에서 '2학년 2학기' 선택 과목 확인 (입학생교육과정 편제표 기준 '선택' 과목만, 공통/지정 제외)
          // 3. 3학년 수강신청 조사 데이터와 대조하여 중복 신청 및 교과군설정 상세 조건 기준 적용 점검
          const priorCandidates = [matchedG3, matchedCur, matchedG2].filter(Boolean);
          priorCandidates.forEach(targetPrior => {
            if (targetPrior && Array.isArray(targetPrior.courseDetails)) {
              targetPrior.courseDetails.forEach(cd => {
                if (!cd || !cd.subject) return;

                // 2학년 과목인지 판별 (1학년·3학년 과목 제외)
                const gStr = String(cd.grade || '');
                const isG2 = gStr.includes('2') || (!gStr.includes('1') && !gStr.includes('3'));
                if (!isG2) return;

                const isS2 = (cd.source === '학생편성현황' || Number(cd.uploadSem) === 2 || Number(cd.semester) === 2);
                const isS1 = !isS2 && (Number(cd.semester || 1) === 1);

                const cleanS = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(cd.subject) : cd.subject;
                const normS = cd.normSubject || (typeof normalizeSubject === 'function' ? normalizeSubject(cleanS) : cleanS);

                if (isS1) {
                  // 2학년 1학기: 교과학습발달상황 기준 '선택' 과목만 확인 ('지정', '공통' 및 검증제외 제외)
                  if (isDesignatedSubject(cleanS, '2학년', 1, cd.category)) return;
                  if (typeof isSubjectExcludedFromValidation === 'function' && isSubjectExcludedFromValidation(cleanS, '2학년')) return;

                  const cKey = `2-1::${normS}`;
                  if (!seenCourseKeys.has(cKey)) {
                    seenCourseKeys.add(cKey);
                    combinedCourseDetails.push({
                      ...cd,
                      subject: cleanS,
                      normSubject: normS,
                      semester: 1,
                      uploadSem: 1,
                      grade: '2학년',
                      source: '교과학습발달상황(2-1선택)'
                    });
                  }
                } else if (isS2) {
                  // 2학년 2학기: 학생편성현황 기준 '선택' 과목만 확인 ('지정', '공통' 및 검증제외 제외)
                  if (isDesignatedSubject(cleanS, '2학년', 2, cd.category)) return;
                  if (typeof isSubjectExcludedFromValidation === 'function' && isSubjectExcludedFromValidation(cleanS, '2학년')) return;

                  const cKey = `2-2::${normS}`;
                  if (!seenCourseKeys.has(cKey)) {
                    seenCourseKeys.add(cKey);
                    combinedCourseDetails.push({
                      ...cd,
                      subject: cleanS,
                      normSubject: normS,
                      semester: 2,
                      uploadSem: 2,
                      grade: '2학년',
                      source: '학생편성현황(2-2선택)'
                    });
                  }
                }
              });
            }
          });
        } else {
          collectDetails(matchedG2);
          collectDetails(matchedCur);
        }

        const studentPriorCourseDetails = combinedCourseDetails;
        const studentPriorSubjs = combinedCourseDetails.map(cd => cd.subject).filter(Boolean);
        const priorSem1Details = combinedCourseDetails.filter(cd => cd.semester === 1);
        const priorSem2Details = combinedCourseDetails.filter(cd => cd.semester === 2);

        // [오직 '선택' 과목만 검토 대상]: 지정 과목은 교과군 미지정 경고 및 검토에서 제외!
        studentAllChoices.forEach(s => {
          if (isDesignatedSubject(s)) return; // 지정 과목 제외
          const cId = getSubjectCategory(s, st.grade);
          if (!cId) unmappedSubjSet.add(s);
        });
        studentPriorSubjs.forEach(s => {
          if (isDesignatedSubject(s)) return; // 지정 과목 제외
          const cId = getSubjectCategory(s, null);
          if (!cId) unmappedSubjSet.add(s);
        });

        const violations = [];
        const catEvaluations = [];

        categories.forEach(cat => {
          // [사용자 중심 탭 기준 직관적 검증 메커니즘]:
          // 탭(학년)별로 등록된 교과군 조건에 대해 학생의 [사전 데이터]와 [수강신청 조사] 중
          // 오직 '선택' 과목만을 대상으로 교과군 선택조건을 엄격히 검토합니다!
          const isCombinedKemCat = isCombinedKorEngMathExactName(cat.name);
          const kemSubCatIds = isCombinedKemCat
            ? new Set(categories.filter(c => isKorOrEngOrMathCategoryName(c.name)).map(c => c.id))
            : null;
          const isCombinedLifeCat = isCombinedLifeLiberalExactName(cat.name);
          const lifeSubCatIds = isCombinedLifeCat
            ? new Set(categories.filter(c => isLifeLiberalSubCategoryName(c.name)).map(c => c.id))
            : null;
          const matchesTargetCat = (cId) => !!cId && (
            cId === cat.id ||
            (isCombinedKemCat && kemSubCatIds.has(cId)) ||
            (isCombinedLifeCat && lifeSubCatIds.has(cId))
          );

          const chosenSubjectsInCat = [];
          const priorSubjectsInCat = [];
          const priorSem1SubjectsInCat = [];
          const priorSem2SubjectsInCat = [];
          const excludedSubjectsInCat = [];

          const isStudentExcluded = (subj) => {
            return (typeof isStudentCategorySubjectExcluded === 'function') &&
              isStudentCategorySubjectExcluded(st.grade, st.classNum, st.studentNum, st.name, cat.id, subj);
          };

          // 1단계: 사전 데이터(기이수 과목) 중 '선택' 과목만 해당 교과군 과목 탐색
          // 1학기/2학기 세부 이력(studentPriorCourseDetails)이 있으면 학기별로 분명하게 분류
          if (studentPriorCourseDetails && studentPriorCourseDetails.length > 0) {
            studentPriorCourseDetails.forEach(cd => {
              const pSubj = cd.subject;
              if (!pSubj) return;
              let cId = getSubjectCategory(pSubj, cat.targetGrade);
              if (!cId) cId = getSubjectCategory(pSubj, null);
              if (!cId) cId = getSubjectCategory(pSubj, '2학년');
              if (!cId) cId = getSubjectCategory(pSubj, '3학년');
              if (!cId) cId = getSubjectCategory(pSubj, '1학년');

              // 학교지정 과목은 교과군 선택 인정에서 원천 제외 ('선택' 과목만 대상)
              // 기이수 과목(통합과학1 등)은 교과군 조건에 온전히 반영

              if (matchesTargetCat(cId)) {
                if (typeof isSubjectExcludedFromValidation === 'function' && isSubjectExcludedFromValidation(pSubj, cd.grade)) {
                  if (!excludedSubjectsInCat.includes(pSubj)) excludedSubjectsInCat.push(pSubj);
                  return;
                }
                if (isStudentExcluded(pSubj)) {
                  if (!excludedSubjectsInCat.includes(pSubj)) excludedSubjectsInCat.push(pSubj);
                  return;
                }
                if (!priorSubjectsInCat.includes(pSubj)) priorSubjectsInCat.push(pSubj);
                const isSem2 = (cd.source === '학생편성현황' || Number(cd.uploadSem) === 2);
                if (isSem2) {
                  if (!priorSem2SubjectsInCat.includes(pSubj)) priorSem2SubjectsInCat.push(pSubj);
                } else {
                  if (!priorSem1SubjectsInCat.includes(pSubj)) priorSem1SubjectsInCat.push(pSubj);
                }
              }
            });
          } else {
            studentPriorSubjs.forEach(pSubj => {
              if (!pSubj) return;
              let cId = getSubjectCategory(pSubj, cat.targetGrade);
              if (!cId) cId = getSubjectCategory(pSubj, null);
              if (!cId) cId = getSubjectCategory(pSubj, '2학년');
              if (!cId) cId = getSubjectCategory(pSubj, '3학년');
              if (!cId) cId = getSubjectCategory(pSubj, '1학년');

              // 기이수 과목은 교과군 매칭에 온전히 반영
              if (matchesTargetCat(cId)) {
                if (isStudentExcluded(pSubj)) {
                  if (!excludedSubjectsInCat.includes(pSubj)) excludedSubjectsInCat.push(pSubj);
                  return;
                }
                if (!priorSubjectsInCat.includes(pSubj)) {
                  priorSubjectsInCat.push(pSubj);
                }
              }
            });
          }

          // 2단계: 수강신청 조사 파일 중 '선택' 과목만 해당 교과군 과목 탐색 ('지정' 제외)
          let surveyPool = [];
          if (cat.targetSemester === '1') surveyPool = studentSem1;
          else if (cat.targetSemester === '2') surveyPool = studentSem2;
          else surveyPool = studentAllChoices;

          surveyPool.forEach(subj => {
            if (isDesignatedSubject(subj)) return; // 지정 과목 제외
            const cId = getSubjectCategory(subj, st.grade);
            if (matchesTargetCat(cId)) {
              if (typeof isSubjectExcludedFromValidation === 'function' && isSubjectExcludedFromValidation(subj, st.grade)) {
                if (!excludedSubjectsInCat.includes(subj)) excludedSubjectsInCat.push(subj);
                return;
              }
              if (isStudentExcluded(subj)) {
                if (!excludedSubjectsInCat.includes(subj)) excludedSubjectsInCat.push(subj);
                return;
              }
              if (!chosenSubjectsInCat.includes(subj)) {
                chosenSubjectsInCat.push(subj);
              }
            }
          });

          // 3단계: 학기 지정 조건인지, 아니면 연간/누적 조건인지에 따라 최종 인정 과목 구성
          let allSubjectsInCat = [];
          let poolType = 'cumulative';

          if (cat.targetSemester === '1') {
            const combinedSet = new Set(chosenSubjectsInCat);
            priorSem1SubjectsInCat.forEach(pSubj => {
              const normP = (typeof normalizeSubject === 'function') ? normalizeSubject(pSubj) : pSubj;
              const alreadyHas = Array.from(combinedSet).some(cs => ((typeof normalizeSubject === 'function') ? normalizeSubject(cs) : cs) === normP);
              if (!alreadyHas) combinedSet.add(pSubj);
            });
            allSubjectsInCat = Array.from(combinedSet);
            poolType = 'current';
          } else if (cat.targetSemester === '2') {
            const combinedSet = new Set(chosenSubjectsInCat);
            priorSem2SubjectsInCat.forEach(pSubj => {
              const normP = (typeof normalizeSubject === 'function') ? normalizeSubject(pSubj) : pSubj;
              const alreadyHas = Array.from(combinedSet).some(cs => ((typeof normalizeSubject === 'function') ? normalizeSubject(cs) : cs) === normP);
              if (!alreadyHas) combinedSet.add(pSubj);
            });
            allSubjectsInCat = Array.from(combinedSet);
            poolType = 'current';
          } else {
            // 연간/전체 조건: 사전 데이터(기이수) + 수강신청 조사(선택) 모두 합산 인정!
            // (동일 과목 중복 카운트 방지)
            const combinedSet = new Set(chosenSubjectsInCat);
            priorSubjectsInCat.forEach(pSubj => {
              const normP = (typeof normalizeSubject === 'function') ? normalizeSubject(pSubj) : pSubj;
              const alreadyHas = Array.from(combinedSet).some(cs => ((typeof normalizeSubject === 'function') ? normalizeSubject(cs) : cs) === normP);
              if (!alreadyHas) {
                combinedSet.add(pSubj);
              }
            });
            allSubjectsInCat = Array.from(combinedSet);
            poolType = 'cumulative';
          }

          const count = allSubjectsInCat.length;
          const totalCredits = allSubjectsInCat.reduce((sum, subj) => sum + getStep3SubjectCredit(subj, sGrade), 0);
          let isViolated = false;
          let reason = '';

          if (cat.ruleType === 'none') {
            isViolated = false;
            reason = '';
          } else if (cat.ruleType === 'min') {
            const minReq = parseInt(cat.minCount ?? cat.minCredits ?? 0, 10);
            if (count < minReq) {
              isViolated = true;
              reason = `${minReq - count}과목 부족 (${count}/${minReq}개)`;
            }
          } else if (cat.ruleType === 'max') {
            const maxReq = parseInt(cat.maxCount ?? cat.maxCredits ?? 0, 10);
            if (count > maxReq) {
              isViolated = true;
              reason = `${count - maxReq}과목 초과 (${count}/${maxReq}개)`;
            }
          } else if (cat.ruleType === 'range') {
            const minReq = parseInt(cat.minCount ?? cat.minCredits ?? 0, 10);
            const maxReq = parseInt(cat.maxCount ?? cat.maxCredits ?? 0, 10);
            if (count < minReq) {
              isViolated = true;
              reason = `${minReq - count}과목 부족 (${count}/${minReq}개)`;
            } else if (count > maxReq) {
              isViolated = true;
              reason = `${count - maxReq}과목 초과 (${count}/${maxReq}개)`;
            }
          } else if (cat.ruleType === 'exact') {
            const exactReq = parseInt(cat.exactCount ?? cat.exactCredits ?? 0, 10);
            if (count < exactReq) {
              isViolated = true;
              reason = `${exactReq - count}과목 부족 (${count}/${exactReq}개)`;
            } else if (count > exactReq) {
              isViolated = true;
              reason = `${count - exactReq}과목 초과 (${count}/${exactReq}개)`;
            }
          }

          const dynamicRuleDesc = formatStep3RuleDesc(cat);
          const effectivePriorCount = (cat.targetSemester === '1' ? priorSem1SubjectsInCat.length : (cat.targetSemester === '2' ? priorSem2SubjectsInCat.length : priorSubjectsInCat.length));
          const effectivePriorSubjs = (cat.targetSemester === '1' ? priorSem1SubjectsInCat : (cat.targetSemester === '2' ? priorSem2SubjectsInCat : priorSubjectsInCat));

          const evalItem = {
            category: cat,
            poolType: poolType,
            ruleDesc: dynamicRuleDesc,
            count: count,
            credits: totalCredits,
            chosenCount: chosenSubjectsInCat.length,
            priorCount: effectivePriorCount,
            subjects: chosenSubjectsInCat,
            priorSubjects: effectivePriorSubjs,
            allSubjects: allSubjectsInCat,
            excludedSubjects: excludedSubjectsInCat,
            isViolated: isViolated,
            reason: reason
          };

          catEvaluations.push(evalItem);

          if (isViolated) {
            violations.push(evalItem);
            catViolationCounts[cat.id] = (catViolationCounts[cat.id] || 0) + 1;
          }
        });

        // 필수 검증: 학기별 선택과목 미입력(0과목) 여부 자동 검출 (새로 추가된 미수행 학생 등 즉시 점검 필요에 반영)
        if (studentSem1.length === 0 || studentSem2.length === 0) {
          const missingSems = [];
          if (studentSem1.length === 0) missingSems.push('1학기');
          if (studentSem2.length === 0) missingSems.push('2학기');
          const unselectEval = {
            category: {
              id: '__unselected__',
              name: '과목 미신청',
              color: 'rose'
            },
            ruleDesc: `[${st.grade} 필수] 학기별 선택과목 신청 완료`,
            count: 0,
            chosenCount: 0,
            priorCount: 0,
            subjects: [],
            priorSubjects: [],
            allSubjects: [],
            isViolated: true,
            reason: `${missingSems.join('·')} 선택과목 미입력 (0과목)`
          };
          violations.unshift(unselectEval);
          catEvaluations.unshift(unselectEval);
          catViolationCounts['__unselected__'] = (catViolationCounts['__unselected__'] || 0) + 1;
        }

        const crossDupsForSt = st.grade === '2학년' ? crossDupsG2 : crossDupsG3;
        // 통합된 기이수/수강 과목 명부로 중복 탐지 실행 (1학기 + 2학기 과목 모두 실시간 대조)
        const syntheticPriorSt = {
          name: st.name,
          classNum: st.classNum,
          studentNum: st.studentNum,
          subjects: studentPriorSubjs,
          courseDetails: studentPriorCourseDetails
        };
        const priorDataMergedForSt = { students: [syntheticPriorSt] };
        const dupList = detectStudentDuplicates(st, priorDataMergedForSt, crossDupsForSt, (st.grade || '2학년').replace(/[^0-9]/g, ''));
        const hasViol = violations.length > 0;
        const hasDup = dupList.length > 0;

        results.push({
          student: st,
          grade: st.grade,
          classNum: st.classNum,
          studentNum: st.studentNum,
          name: st.name,
          isDuplicateName: !!(matchedG3?.isDuplicateName || matchedG2?.isDuplicateName || matchedCur?.isDuplicateName),
          sem1: studentSem1,
          sem2: studentSem2,
          allChoices: studentAllChoices,
          priorDetails: studentPriorCourseDetails,
          priorSem1: priorSem1Details.map(cd => cd.subject),
          priorSem2: priorSem2Details.map(cd => cd.subject),
          isPass: !hasViol && !hasDup,
          isCategoryPass: !hasViol,
          hasViol: hasViol,
          hasDup: hasDup,
          violations: violations,
          dupList: dupList,
          evaluations: catEvaluations
        });
        } catch (stErr) {
          console.error('[이수과목 검증] 개별 학생 검증 중 예외 발생:', st, stErr);
        }
      });

      results.sort((a, b) => {
        if (a.isPass !== b.isPass) return a.isPass ? 1 : -1;
        if (a.grade !== b.grade) return a.grade.localeCompare(b.grade);
        const ca = parseInt(String(a.classNum || '').replace(/[^0-9]/g, ''), 10) || 0;
        const cb = parseInt(String(b.classNum || '').replace(/[^0-9]/g, ''), 10) || 0;
        if (ca !== cb) return ca - cb;
        const sa = parseInt(String(a.studentNum || '').replace(/[^0-9]/g, ''), 10) || 0;
        const sb = parseInt(String(b.studentNum || '').replace(/[^0-9]/g, ''), 10) || 0;
        return sa - sb;
      });

      const passedCount = results.filter(r => r.isPass).length;
      const violatedCount = results.filter(r => r.hasViol).length;
      const duplicateCount = results.filter(r => r.hasDup).length;
      const needGuidanceCount = results.filter(r => !r.isPass).length;

      window._step3LastValidationResult = {
        results: results,
        totalCount: allStudents.length,
        grade2Count: 0,
        grade3Count: allStudents.length,
        passedCount: passedCount,
        violatedCount: violatedCount,
        duplicateCount: duplicateCount,
        needGuidanceCount: needGuidanceCount,
        catViolationCounts: catViolationCounts,
        unmappedSubjects: Array.from(unmappedSubjSet),
        timestamp: new Date()
      };

      // 점검 결과를 상태에 즉시 동기화 (JSON 백업 파일 저장 시 포함)
      syncStep3ValidationResultToState();

      renderStep3UI();

      const addedCount = results.filter(r => r.student && r.student.isNewlyAdded).length;

      if (showAlert) {
        if (categories.length === 0 && allStudents.length > 0) {
          alert(`✅ 교과군 선택 조건 검증 완료!
- 검증 대상: 총 ${allStudents.length}명 (3학년 전용 ${allStudents.length}명${addedCount > 0 ? ` / 웹 추가학생 ${addedCount}명 포함` : ''})
- 점검 필요 (위반·중복·미신청): ${needGuidanceCount}명
- 조건 충족 (정상): ${passedCount}명
※ 안내: 등록된 교과군이 아직 없습니다. [1. 교과군 및 조건 등록/관리]에서 교과군 조건을 추가하시면 세부 위반 여부까지 정밀하게 검증됩니다.`);
        } else if (allStudents.length === 0) {
          alert('⚠️ 검증할 3학년 학생 데이터가 없습니다. 학생 수강신청 엑셀 파일을 먼저 업로드해주세요. 학생 수강신청 엑셀 파일을 먼저 업로드해주세요.');
        } else {
          alert(`✅ 교과군 선택 조건 검증 완료!
- 검증 대상: 총 ${allStudents.length}명 (3학년 전용 ${allStudents.length}명${addedCount > 0 ? ` / 웹 추가학생 ${addedCount}명 포함` : ''})
- 점검 필요 학생: ${needGuidanceCount}명 (교과군 위반·미신청 ${violatedCount}명, 과목 중복 ${duplicateCount}명)
- 조건 충족 (정상): ${passedCount}명${unmappedSubjSet.size > 0 ? `
- 교과군 미지정 과목: ${unmappedSubjSet.size}건` : ''}`);
        }
      }

      return window._step3LastValidationResult;
    }

    // =========================================================================
    // 6. SUBJECT CATEGORY MANAGER (전체 시수종합 연동 교과군 및 과목 클릭클릭 배정)
    // =========================================================================

    window._scmActiveCategoryId = null;
    window._scmSubjectFilters = {
      grade: 'all',
      type: 'all',
      catStatus: 'unmapped',
      search: ''
    };
    window._scmFormCurColor = 'blue';
    window._scmHighlightedSubject = null;

    
    // Step 3 Subject Mapping Modal Controller
    window.openStep3MappingModal = function() {
      const modal = document.getElementById('step3MappingModal');
      if (modal) {
        modal.classList.remove('hidden');
        const badge = document.getElementById('step3ModalMappingYearBadge');
        if (badge) badge.textContent = MultiState.activeAcademicYear || '2027학년도';
        if (typeof renderStep3MappingTable === 'function') {
          renderStep3MappingTable();
        }
      }
    };
    window.closeStep3MappingModal = function() {
      const modal = document.getElementById('step3MappingModal');
      if (modal) modal.classList.add('hidden');
    };

    function openSubjectCategoryManagerModal(preferredSubject = null, preferredGrade = null) {
      const modal = document.getElementById('subjectCategoryManagerModal');
      if (!modal) return;

      const sData = getStep3Data();
      const categories = sData.categories || [];

      // Set active category to first one if not set
      if (!window._scmActiveCategoryId || !categories.some(c => c.id === window._scmActiveCategoryId)) {
        window._scmActiveCategoryId = categories.length > 0 ? categories[0].id : null;
      }

      // Reset filters so all subjects are available by default
      window._scmSubjectFilters = {
      grade: 'all',
      type: 'all',
      catStatus: 'unmapped',
      search: ''
    };

      const searchInput = document.getElementById('scmFilterSearch');
      if (searchInput) searchInput.value = '';
      const filterType = document.getElementById('scmFilterType');
      if (filterType) filterType.value = 'all';
      const filterCatStatus = document.getElementById('scmFilterCatStatus');
      if (filterCatStatus) filterCatStatus.value = 'unmapped';

      ['All', '1', '2', '3'].forEach(k => {
        const btn = document.getElementById('scmFilterGrade' + k);
        if (!btn) return;
        if (k === 'All') {
          btn.className = 'px-2 py-0.5 rounded font-black bg-slate-700 text-white shadow-2xs';
        } else {
          btn.className = 'px-2 py-0.5 rounded font-medium text-slate-600 hover:text-slate-900';
        }
      });

      // If preferredSubject passed from table:
      if (preferredSubject) {
        window._scmHighlightedSubject = preferredSubject;
        const catId = getSubjectCategory(preferredSubject, preferredGrade);
        if (catId) {
          window._scmActiveCategoryId = catId;
        }
      } else {
        window._scmHighlightedSubject = null;
      }

      const yearBadge = document.getElementById('scmActiveYearBadge');
      if (yearBadge) yearBadge.textContent = MultiState?.activeAcademicYear || '2027학년도';

      renderScmModal();
      modal.classList.remove('hidden');

      // Scroll smoothly to preferredSubject if present
      if (preferredSubject) {
        setTimeout(() => {
          const card = document.querySelector(`[data-scm-subj="${escapeHtml(preferredSubject)}"]`);
          if (card) {
            card.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 120);
      }
    }
    window.openSubjectCategoryManagerModal = openSubjectCategoryManagerModal;

    function closeSubjectCategoryManagerModal() {
      try {
        if (typeof getStep3Data === 'function' && typeof saveStep3Data === 'function') {
          const sData = getStep3Data();
          saveStep3Data(sData);
        }
        if (typeof saveAllState === 'function') saveAllState();
        const modal = document.getElementById('subjectCategoryManagerModal');
        if (modal) modal.classList.add('hidden');
        if (typeof renderAllGradesCurriculumTable === 'function') renderAllGradesCurriculumTable();
        if (typeof renderStep3UI === 'function') {
          // window._step3LastValidationResult = null;
        }
      } catch (err) {
        console.error('closeSubjectCategoryManagerModal error:', err);
      }
    }
    window.closeSubjectCategoryManagerModal = closeSubjectCategoryManagerModal;

    function renderScmModal() {
      const sData = getStep3Data();
      const categories = (sData.categories || []).filter(c => !isCombinedKorEngMathExactName(c.name) && !isCombinedLifeLiberalExactName(c.name));
      const subjects = getAllCurriculumSubjectsForStep3();

      // 요구사항: '입학생 교육과정' 업로드 파일에 없는 과목은 배정 대기 과목 목록에 배치하기
      if (!sData.manualMappings) sData.manualMappings = {};
      let autoCleaned = false;
      subjects.forEach(cs => {
        const neisInfo = (typeof getSubjectNeisInfo === 'function') ? getSubjectNeisInfo(cs.subject, cs.grade) : null;
        if (!neisInfo) {
          const key = `${cs.grade}::${cs.subject}`;
          // 사용자가 수동으로 이동한 것이 아니라면 배정 대기(미배정) 상태로 유지
          if (!sData.manualMappings[key] && !sData.manualMappings[cs.subject]) {
            if (sData.mappings[key] || sData.mappings[cs.subject]) {
              delete sData.mappings[key];
              delete sData.mappings[cs.subject];
              autoCleaned = true;
            }
          }
        }
      });
      if (autoCleaned) {
        saveStep3Data(sData);
      }

      // Ensure active category is valid
      if (!window._scmActiveCategoryId || !categories.some(c => c.id === window._scmActiveCategoryId)) {
        window._scmActiveCategoryId = categories.length > 0 ? categories[0].id : null;
      }
      const activeCat = categories.find(c => c.id === window._scmActiveCategoryId);

      // Update toolbar summary badge in main allGrades section
      const mainSummaryBadge = document.getElementById('allGradesCategorySummaryBadge');
      if (mainSummaryBadge) {
        mainSummaryBadge.textContent = `${categories.length}개 군`;
      }

      // Left panel header badge
      const catCountBadge = document.getElementById('scmCategoryCountBadge');
      if (catCountBadge) catCountBadge.textContent = `${categories.length}개`;

      // 1. Render Category Selector Tabs / Pills
      const tabsContainer = document.getElementById('scmCategoryTabsContainer');
      if (tabsContainer) {
        if (categories.length === 0) {
          tabsContainer.innerHTML = '<span class="text-xs text-slate-400 p-1">등록된 교과군이 없습니다. [+ 교과군 추가]를 클릭하세요.</span>';
        } else {
          tabsContainer.innerHTML = categories.map(cat => {
            const isSel = cat.id === window._scmActiveCategoryId;
            const col = STEP3_COLOR_SCHEMES[cat.color] || STEP3_COLOR_SCHEMES.blue;
            let assignedCount = 0;
            subjects.forEach(cs => {
              if (getSubjectCategory(cs.subject, cs.grade) === cat.id) assignedCount++;
            });

            return `
              <button type="button" 
                      onclick="window.selectScmActiveCategory('${cat.id}')" 
                      ondblclick="window.quickRenameScmCategory('${cat.id}')" 
                      title="클릭: 선택 | 더블클릭: 명칭 변경" 
                      class="px-2.5 py-1 rounded-lg text-xs font-bold transition-all cursor-pointer flex items-center gap-1.5 ${
                        isSel 
                          ? col.badge + ' ring-2 ring-indigo-400 shadow-2xs font-extrabold scale-[1.02]' 
                          : 'bg-slate-100 text-slate-600 hover:bg-slate-200 border border-slate-200'
                      }">
                <span class="w-2 h-2 rounded-full ${col.dot}"></span>
                <span>${cat.name}</span>
                <span class="text-[10px] px-1.5 py-0.2 rounded-full bg-white/80 font-black">${assignedCount}</span>
              </button>
            `;
          }).join('');
        }
      }

      // 2. Render Active Category Detail & Rule Banner
      const bannerEl = document.getElementById('scmActiveCategoryBanner');
      if (bannerEl) {
        if (!activeCat) {
          bannerEl.innerHTML = '<span class="text-xs text-slate-400 italic">교과군을 선택하거나 새로 추가해주세요.</span>';
        } else {
          const col = STEP3_COLOR_SCHEMES[activeCat.color] || STEP3_COLOR_SCHEMES.blue;
          const ruleDesc = formatStep3RuleDesc(activeCat);
          bannerEl.innerHTML = `
            <div class="flex items-center justify-between gap-2 flex-wrap">
              <div class="flex items-center gap-1.5 flex-wrap">
                <span class="w-3 h-3 rounded-full ${col.dot}"></span>
                <span class="text-sm font-black text-slate-900 cursor-pointer hover:text-indigo-600 flex items-center gap-1" onclick="window.quickRenameScmCategory('${activeCat.id}')" title="클릭하여 교과군 명칭 즉시 변경">
                  ${activeCat.name}
                  <span class="text-xs text-slate-400 hover:text-indigo-600">✏️</span>
                </span>
                
                <span class="text-[11px] px-2 py-0.5 rounded-full font-bold ${col.badge}">현재 편집 중</span>
              </div>
              <div class="flex items-center gap-1">
                <button type="button" onclick="window.deleteStep3Category('${activeCat.id}'); window.renderScmModal();" class="px-2 py-1 text-xs font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg border border-rose-200 transition cursor-pointer" title="이 교과군 삭제">삭제</button>
              </div>
            </div>
            <div class="text-[11px] text-slate-600 font-medium pt-1">
              <span>📌 <b>선택 조건:</b> ${ruleDesc}</span>
            </div>
          `;
        }
      }

      // 3. Render LEFT PANEL: Subjects Assigned to Active Category
      const leftContainer = document.getElementById('scmLeftSubjectsContainer');
      const leftBadge = document.getElementById('scmLeftAssignedCountBadge');
      const leftAssignedSubjs = activeCat 
        ? subjects.filter(cs => getSubjectCategory(cs.subject, cs.grade) === activeCat.id) 
        : [];

      if (leftBadge) leftBadge.textContent = `${leftAssignedSubjs.length}과목 배정됨`;

      if (leftContainer) {
        if (!activeCat) {
          leftContainer.innerHTML = '<div class="p-8 text-center text-slate-400 font-medium">선택된 교과군이 없습니다.</div>';
        } else if (leftAssignedSubjs.length === 0) {
          leftContainer.innerHTML = `
            <div class="p-8 text-center border-2 border-dashed border-slate-200 rounded-2xl bg-white space-y-2">
              <span class="text-2xl">📥</span>
              <p class="text-xs font-bold text-slate-700">아직 [ ${activeCat.name} ]에 배정된 과목이 없습니다.</p>
              <p class="text-[11px] text-slate-400">오른쪽 목록에서 과목을 클릭하면 이쪽(왼쪽)으로 즉시 이동합니다.</p>
            </div>
          `;
        } else {
          leftContainer.innerHTML = leftAssignedSubjs.map(cs => {
            const isHighlighted = window._scmHighlightedSubject && (cs.subject === window._scmHighlightedSubject);
            const statusBadge = cs.status === '폐강'
              ? '<span class="text-[9px] px-1 rounded bg-rose-50 text-rose-700 border border-rose-200 font-medium">폐강</span>'
              : '';
            const isExcluded = (typeof isSubjectExcludedFromValidation === 'function') ? isSubjectExcludedFromValidation(cs.subject, cs.grade) : false;
            const neisInfo = (typeof getSubjectNeisInfo === 'function') ? getSubjectNeisInfo(cs.subject, cs.grade) : null;
            const subjTypeBadge = (typeof getSubjectTypeForStep3 === 'function' ? getSubjectTypeForStep3(cs.subject, cs.grade, sData) : '') || cs.subjectType || neisInfo?.subjectType || '';
            const subjTypeBadgeCls = subjTypeBadge === '공통'
              ? 'bg-purple-100 text-purple-800 border-purple-200'
              : (subjTypeBadge === '일반 선택'
                ? 'bg-sky-50 text-sky-700 border-sky-200'
                : (subjTypeBadge === '진로 선택'
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  : (subjTypeBadge === '융합 선택' ? 'bg-violet-50 text-violet-700 border-violet-200' : 'bg-slate-100 text-slate-700 border-slate-200')));

            return `
              <div data-scm-subj="${escapeHtml(cs.subject)}"
                   onclick="window.moveSubjectToRight('${encodeURIComponent(cs.grade)}', '${encodeURIComponent(cs.subject)}')" 
                   class="group p-2.5 rounded-xl border border-indigo-200 bg-white hover:border-rose-300 hover:bg-rose-50/30 transition-all cursor-pointer flex items-center justify-between gap-3 shadow-3xs hover:scale-[1.008] select-none ${isHighlighted ? 'ring-2 ring-amber-400 bg-amber-50/50' : ''}"
                   title="클릭 시 왼쪽 목록에서 제외되어 오른쪽으로 이동합니다">
                
                <div class="flex items-center gap-2 min-w-0 flex-wrap">
                  <div class="flex items-center gap-1 shrink-0">
                    <span class="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 border border-slate-200">${cs.grade} ${cs.semester}학기</span>
                    <span class="text-[10px] font-medium px-1 py-0.2 rounded border ${cs.category === '지정' ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-sky-50 text-sky-700 border-sky-200'}">${cs.category || '선택'}</span>
                    ${subjTypeBadge ? `<span class="text-[9px] font-bold px-1 py-0.2 rounded border ${subjTypeBadgeCls}">${subjTypeBadge}</span>` : ''}
                    ${(subjTypeBadge === '공통' || neisInfo?.isCommon) ? `<span class="text-[9px] font-black px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 shadow-3xs" title="입학생 교육과정 편성표 '공통' 과목으로 검증에서 제외됩니다">검증 제외 (공통)</span>` : ''}
                    ${!neisInfo ? `<span class="text-[9px] font-black px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 shadow-3xs" title="입학생 교육과정 편성표 파일에 없는 과목입니다">⚠️ 편성표 외 과목</span>` : ''}
                    ${statusBadge}
                  </div>
                  <div class="font-extrabold text-xs sm:text-sm text-slate-800 truncate">
                    ${cs.subject}
                  </div>
                  <div class="text-[11px] text-slate-400 shrink-0 font-medium">
                    (${cs.hours}시수 | ${cs.teacher || '미배정'})
                  </div>
                </div>

                <div class="shrink-0 flex items-center gap-2">
                  <label class="flex items-center gap-1 text-[11px] cursor-pointer hover:bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 shrink-0 bg-slate-50" onclick="event.stopPropagation();" title="체크 시 이수과목 조건 검증에서 제외됩니다 (공통과목 기본 제외)">
                    <input type="checkbox" ${isExcluded ? 'checked' : ''} onchange="window.toggleSubjectValidationExclusion('${cs.grade}', '${escapeHtml(cs.subject)}', this.checked); event.stopPropagation();" class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5" />
                    <span class="text-[10px] ${isExcluded ? 'text-amber-800 font-extrabold' : 'text-slate-500'}">검증제외</span>
                  </label>
                  <span class="text-[11px] font-bold px-2 py-0.5 rounded-full bg-rose-50 text-rose-600 border border-rose-200 group-hover:bg-rose-100 group-hover:text-rose-700 flex items-center gap-1 shadow-3xs transition">
                    <span>➔ 제외</span>
                  </span>
                </div>

              </div>
            `;
          }).join('');
        }
      }

      // 4. Update Right Panel Header Notice
      const rightTargetName = document.getElementById('scmRightTargetCategoryName');
      if (rightTargetName) {
        rightTargetName.textContent = activeCat ? activeCat.name : '선택된 교과군';
      }

      // 5. Render RIGHT PANEL: Subjects NOT in Active Category
      const filter = window._scmSubjectFilters;
      let rightAvailableSubjs = subjects.filter(cs => {
        // Exclude subjects that already belong to ACTIVE category
        const catId = getSubjectCategory(cs.subject, cs.grade);
        if (activeCat && catId === activeCat.id) return false;

        if (filter.grade !== 'all' && cs.grade !== filter.grade) return false;
        const csNeisInfo = (typeof getSubjectNeisInfo === 'function') ? getSubjectNeisInfo(cs.subject, cs.grade) : null;
        const isNonNeis = !csNeisInfo;

        if (filter.type === '선택' && cs.category !== '선택' && cs.category !== '학생선택') return false;
        if (filter.type === '지정' && cs.category !== '지정' && cs.category !== '학교지정') return false;
        if (filter.type === 'nonNeis' && !isNonNeis) return false;

        if (filter.catStatus === 'unmapped') {
          if (catId) return false;
        } else if (filter.catStatus === 'otherMapped') {
          if (!catId) return false;
        }

        if (filter.search.trim()) {
          const q = filter.search.trim().toLowerCase();
          const matchSubj = (cs.subject || '').toLowerCase().includes(q);
          const matchTeacher = (cs.teacher || '').toLowerCase().includes(q);
          if (!matchSubj && !matchTeacher) return false;
        }

        return true;
      });

      const rightBadge = document.getElementById('scmRightAvailableCountBadge');
      if (rightBadge) rightBadge.textContent = `${rightAvailableSubjs.length}과목 대기`;

      const rightContainer = document.getElementById('scmSubjectCardsContainer');
      if (rightContainer) {
        if (!activeCat) {
          rightContainer.innerHTML = '<div class="p-8 text-center text-slate-400 font-medium">왼쪽에서 교과군을 먼저 선택해주세요.</div>';
        } else if (rightAvailableSubjs.length === 0) {
          rightContainer.innerHTML = '<div class="p-8 text-center text-slate-400 font-medium">조건에 해당하는 대기 과목이 없습니다. <button type="button" onclick="window.resetScmSubjectFilters()" class="text-indigo-600 underline font-bold ml-1 cursor-pointer">전체 보기</button></div>';
        } else {
          rightContainer.innerHTML = rightAvailableSubjs.map(cs => {
            const assignedCatId = getSubjectCategory(cs.subject, cs.grade);
            const otherCat = assignedCatId ? categories.find(c => c.id === assignedCatId) : null;
            const otherCol = otherCat ? (STEP3_COLOR_SCHEMES[otherCat.color] || STEP3_COLOR_SCHEMES.blue) : null;
            const isHighlighted = window._scmHighlightedSubject && (cs.subject === window._scmHighlightedSubject);

            const statusBadge = cs.status === '폐강'
              ? '<span class="text-[9px] px-1 rounded bg-rose-50 text-rose-700 border border-rose-200 font-medium">폐강</span>'
              : '';
            const isExcluded = (typeof isSubjectExcludedFromValidation === 'function') ? isSubjectExcludedFromValidation(cs.subject, cs.grade) : false;
            const neisInfo = (typeof getSubjectNeisInfo === 'function') ? getSubjectNeisInfo(cs.subject, cs.grade) : null;
            const subjTypeBadge = (typeof getSubjectTypeForStep3 === 'function' ? getSubjectTypeForStep3(cs.subject, cs.grade, sData) : '') || cs.subjectType || neisInfo?.subjectType || '';
            const subjTypeBadgeCls = subjTypeBadge === '공통'
              ? 'bg-purple-100 text-purple-800 border-purple-200'
              : (subjTypeBadge === '일반 선택'
                ? 'bg-sky-50 text-sky-700 border-sky-200'
                : (subjTypeBadge === '진로 선택'
                  ? 'bg-indigo-50 text-indigo-700 border-indigo-200'
                  : (subjTypeBadge === '융합 선택' ? 'bg-violet-50 text-violet-700 border-violet-200' : 'bg-slate-100 text-slate-700 border-slate-200')));

            return `
              <div data-scm-subj="${escapeHtml(cs.subject)}"
                   onclick="window.moveSubjectToLeft('${encodeURIComponent(cs.grade)}', '${encodeURIComponent(cs.subject)}')" 
                   class="group p-2.5 rounded-xl border border-slate-200 bg-white hover:border-indigo-400 hover:bg-indigo-50/30 transition-all cursor-pointer flex items-center justify-between gap-3 shadow-3xs hover:scale-[1.008] select-none ${isHighlighted ? 'ring-2 ring-amber-400 bg-amber-50/50' : ''}"
                   title="클릭 시 왼쪽 [ ${activeCat.name} ] 교과군으로 이동합니다">
                
                <div class="flex items-center gap-2 min-w-0 flex-wrap">
                  <div class="flex items-center gap-1 shrink-0">
                    <span class="text-[10px] font-bold px-1.5 py-0.2 rounded bg-slate-100 text-slate-600 border border-slate-200">${cs.grade} ${cs.semester}학기</span>
                    <span class="text-[10px] font-medium px-1 py-0.2 rounded border ${cs.category === '지정' ? 'bg-amber-50 text-amber-800 border-amber-200' : 'bg-sky-50 text-sky-700 border-sky-200'}">${cs.category || '선택'}</span>
                    ${subjTypeBadge ? `<span class="text-[9px] font-bold px-1 py-0.2 rounded border ${subjTypeBadgeCls}">${subjTypeBadge}</span>` : ''}
                    ${(subjTypeBadge === '공통' || neisInfo?.isCommon) ? `<span class="text-[9px] font-black px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 shadow-3xs" title="입학생 교육과정 편성표 '공통' 과목으로 검증에서 제외됩니다">검증 제외 (공통)</span>` : ''}
                    ${!neisInfo ? `<span class="text-[9px] font-black px-1.5 py-0.2 rounded bg-amber-100 text-amber-900 border border-amber-300 shadow-3xs" title="입학생 교육과정 편성표 파일에 없는 과목입니다">⚠️ 편성표 외 과목</span>` : ''}
                    ${statusBadge}
                  </div>
                  <div class="font-extrabold text-xs sm:text-sm text-slate-800 truncate">
                    ${cs.subject}
                  </div>
                  <div class="text-[11px] text-slate-400 shrink-0 font-medium">
                    (${cs.hours}시수 | ${cs.teacher || '미배정'})
                  </div>
                </div>

                <div class="shrink-0 flex items-center gap-1.5">
                  <label class="flex items-center gap-1 text-[11px] cursor-pointer hover:bg-slate-100 px-1.5 py-0.5 rounded border border-slate-200 shrink-0 bg-slate-50" onclick="event.stopPropagation();" title="체크 시 이수과목 조건 검증에서 제외됩니다 (공통과목 기본 제외)">
                    <input type="checkbox" ${isExcluded ? 'checked' : ''} onchange="window.toggleSubjectValidationExclusion('${cs.grade}', '${escapeHtml(cs.subject)}', this.checked); event.stopPropagation();" class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 w-3.5 h-3.5" />
                    <span class="text-[10px] ${isExcluded ? 'text-amber-800 font-extrabold' : 'text-slate-500'}">검증제외</span>
                  </label>
                  ${otherCat ? `
                    <span class="text-[10px] font-medium px-2 py-0.5 rounded-full ${otherCol ? otherCol.badge : 'bg-slate-100 text-slate-600'} border" title="현재 ${otherCat.name} 교과군">
                      다른군: ${otherCat.name}
                    </span>
                  ` : `
                    <span class="text-[10px] font-medium px-2 py-0.5 rounded-full bg-slate-50 text-slate-400 border border-dashed border-slate-200">
                      미지정
                    </span>
                  `}
                  <span class="text-[11px] font-bold px-2.5 py-0.8 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200 group-hover:bg-indigo-600 group-hover:text-white flex items-center gap-1 shadow-3xs transition">
                    <span>⬅️ 담기</span>
                  </span>
                </div>

              </div>
            `;
          }).join('');
        }
      }

      // 6. Update Footer stats
      const footerEl = document.getElementById('scmFooterSummaryText');
      if (footerEl) {
        let assignedCount = 0;
        subjects.forEach(cs => {
          if (getSubjectCategory(cs.subject, cs.grade)) assignedCount++;
        });
        const activeName = activeCat ? activeCat.name : '선택 없음';
        footerEl.textContent = `통계: 현재 [${activeName}] 소속 ${leftAssignedSubjs.length}과목 | 전체 배정 완료 ${assignedCount}과목 / 미지정 ${subjects.length - assignedCount}과목 (총 ${subjects.length}과목)`;
      }

      if (window._scmHighlightedSubject) {
        setTimeout(() => {
          const safeSel = (typeof CSS !== 'undefined' && CSS.escape)
            ? CSS.escape(window._scmHighlightedSubject)
            : String(window._scmHighlightedSubject).replace(/"/g, '\\"');
          const el = document.querySelector(`#scmSubjectCardsContainer [data-scm-subj="${safeSel}"]`)
            || document.querySelector(`#scmLeftSubjectsContainer [data-scm-subj="${safeSel}"]`);
          if (el) {
            el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
          }
        }, 30);
      }
    }
    window.renderScmModal = renderScmModal;

    function selectScmActiveCategory(catId) {
      window._scmActiveCategoryId = catId;
      window._scmHighlightedSubject = null;
      renderScmModal();

      // 수정 폼(scmCategoryFormWrapper)이 열려 있는 상태라면 선택한 교과군 정보로 즉시 내용 자동 갱신
      const wrapper = document.getElementById('scmCategoryFormWrapper');
      if (wrapper && !wrapper.classList.contains('hidden')) {
        openScmCategoryEditForm(catId);
      }
    }
    window.selectScmActiveCategory = selectScmActiveCategory;

    // Movement: RIGHT TO LEFT (Add to active category)
    function moveSubjectToLeft(grade, subject) {
      try {
        if (typeof grade === 'string' && grade.includes('%')) grade = decodeURIComponent(grade);
        if (typeof subject === 'string' && subject.includes('%')) subject = decodeURIComponent(subject);
      } catch (e) {}

      const activeCatId = window._scmActiveCategoryId;
      if (!activeCatId) {
        alert('먼저 왼쪽에서 배정할 교과군을 선택해주세요.');
        return;
      }
      const sData = getStep3Data();
      if (!sData.mappings) sData.mappings = {};
      if (!sData.manualMappings) sData.manualMappings = {};
      if (!sData.explicitlyUnmapped) sData.explicitlyUnmapped = {};

      const key = `${grade}::${subject}`;
      const cleanSubj = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(subject) : String(subject).replace(/[\(\[].*?[\)\]]/g, '').trim();
      const normSubject = (typeof normalizeSubject === 'function') ? normalizeSubject(cleanSubj) : cleanSubj.replace(/\s+/g, '');
      const cleanKey = `${grade}::${cleanSubj}`;
      const normKey = `${grade}::${normSubject}`;

      // 명시적 제외 기록 해제
      delete sData.explicitlyUnmapped[key];
      delete sData.explicitlyUnmapped[cleanKey];
      delete sData.explicitlyUnmapped[normKey];
      delete sData.explicitlyUnmapped[subject];
      delete sData.explicitlyUnmapped[cleanSubj];
      delete sData.explicitlyUnmapped[normSubject];

      sData.mappings[key] = activeCatId;
      sData.mappings[subject] = activeCatId;
      sData.mappings[normKey] = activeCatId;
      sData.mappings[normSubject] = activeCatId;

      // 사용자가 직접 교과군에 배정한 과목으로 명시적 등록 (편성표 외 과목 자동 삭제 방지)
      sData.manualMappings[key] = true;
      sData.manualMappings[subject] = true;
      sData.manualMappings[normKey] = true;
      sData.manualMappings[normSubject] = true;

      if (typeof syncSubjectToCustomMaster === 'function') {
        syncSubjectToCustomMaster(cleanSubj, activeCatId, sData);
      }

      window._scmHighlightedSubject = subject;
      saveStep3Data(sData);
      renderScmModal();
      if (typeof renderStep3SubjectMappingTable === 'function') renderStep3SubjectMappingTable();
      if (typeof renderScmCategoryConfigModal === 'function') renderScmCategoryConfigModal();
      window._step3LastValidationResult = null;
    }

    function syncSubjectToCustomMaster(cleanSubj, catId, sData) {
      if (!cleanSubj || !catId || !sData || !Array.isArray(sData.categories)) return;
      const targetCat = sData.categories.find(c => c.id === catId);
      if (!targetCat || !targetCat.name) return;
      const targetGroup = String(targetCat.name).trim();
      const normSubj = (typeof normalizeSubject === 'function') ? normalizeSubject(cleanSubj) : cleanSubj.replace(/\s+/g, '');

      const baseMaster = [
        ...(typeof DEFAULT_2022_ELECTIVE_MASTER !== 'undefined' ? DEFAULT_2022_ELECTIVE_MASTER : []),
        { group: '국어', subject: '공통국어1', subjectType: '공통' },
        { group: '국어', subject: '공통국어2', subjectType: '공통' },
        { group: '수학', subject: '공통수학1', subjectType: '공통' },
        { group: '수학', subject: '공통수학2', subjectType: '공통' },
        { group: '영어', subject: '공통영어1', subjectType: '공통' },
        { group: '영어', subject: '공통영어2', subjectType: '공통' },
        { group: '사회', subject: '통합사회1', subjectType: '공통' },
        { group: '사회', subject: '통합사회2', subjectType: '공통' },
        { group: '과학', subject: '통합과학1', subjectType: '공통' },
        { group: '과학', subject: '통합과학2', subjectType: '공통' },
        { group: '과학', subject: '과학탐구실험1', subjectType: '공통' },
        { group: '과학', subject: '과학탐구실험2', subjectType: '공통' }
      ];
      const baseMatch = baseMaster.find(it => {
        const n = (typeof normalizeSubject === 'function') ? normalizeSubject(it.subject) : it.subject.replace(/\s+/g, '');
        return n === normSubj;
      });
      if (baseMatch && baseMatch.group === targetGroup) {
        return; // 이미 기본 마스터에 동일 교과군으로 등록됨
      }

      const neisInfo = (typeof getSubjectNeisInfo === 'function') ? getSubjectNeisInfo(cleanSubj) : null;
      const inferredType = (neisInfo && neisInfo.subjectType) ? neisInfo.subjectType : (baseMatch?.subjectType || '일반 선택');

      const list = [...getCustomMasterSubjects()];
      const existingIdx = list.findIndex(it => {
        const n = (typeof normalizeSubject === 'function') ? normalizeSubject(it.subject) : String(it.subject || '').replace(/\s+/g, '');
        return n === normSubj;
      });
      if (existingIdx >= 0) {
        list[existingIdx] = { ...list[existingIdx], group: targetGroup, subject: cleanSubj, subjectType: list[existingIdx].subjectType || inferredType };
      } else {
        list.push({ group: targetGroup, subject: cleanSubj, subjectType: inferredType });
      }
      saveCustomMasterSubjects(list);
    }
    window.moveSubjectToLeft = moveSubjectToLeft;

    // Movement: LEFT TO RIGHT (Remove from active category)
    function moveSubjectToRight(grade, subject) {
      try {
        if (typeof grade === 'string' && grade.includes('%')) grade = decodeURIComponent(grade);
        if (typeof subject === 'string' && subject.includes('%')) subject = decodeURIComponent(subject);
      } catch (e) {}

      const sData = getStep3Data();
      if (!sData.mappings) sData.mappings = {};
      if (!sData.manualMappings) sData.manualMappings = {};
      if (!sData.explicitlyUnmapped) sData.explicitlyUnmapped = {};

      const key = `${grade}::${subject}`;
      const cleanSubj = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(subject) : String(subject).replace(/[\(\[].*?[\)\]]/g, '').trim();
      const normSubject = (typeof normalizeSubject === 'function') ? normalizeSubject(cleanSubj) : cleanSubj.replace(/\s+/g, '');
      const cleanKey = `${grade}::${cleanSubj}`;
      const normKey = `${grade}::${normSubject}`;

      delete sData.mappings[key];
      delete sData.mappings[cleanKey];
      delete sData.mappings[subject];
      delete sData.mappings[cleanSubj];
      delete sData.mappings[normKey];
      delete sData.mappings[normSubject];

      delete sData.manualMappings[key];
      delete sData.manualMappings[cleanKey];
      delete sData.manualMappings[subject];
      delete sData.manualMappings[cleanSubj];
      delete sData.manualMappings[normKey];
      delete sData.manualMappings[normSubject];

      // 다른 학년 폴백 및 자동 매칭(편제표/휴리스틱)에 의해 다시 배정되지 않도록 명시적 제외(미지정) 기록
      if (grade) {
        sData.explicitlyUnmapped[key] = true;
        sData.explicitlyUnmapped[cleanKey] = true;
        sData.explicitlyUnmapped[normKey] = true;
      } else {
        sData.explicitlyUnmapped[subject] = true;
        sData.explicitlyUnmapped[cleanSubj] = true;
        sData.explicitlyUnmapped[normSubject] = true;
      }

      // 오른쪽 필터가 '타 교과군 배정만 보기'였다면 방금 제외한 과목이 오른쪽에 보이도록 '미지정'으로 전환
      if (window._scmSubjectFilters && window._scmSubjectFilters.catStatus === 'otherMapped') {
        window._scmSubjectFilters.catStatus = 'unmapped';
        const filterCatStatus = document.getElementById('scmFilterCatStatus');
        if (filterCatStatus) filterCatStatus.value = 'unmapped';
      }

      window._scmHighlightedSubject = subject;
      saveStep3Data(sData);
      renderScmModal();
      if (typeof renderStep3SubjectMappingTable === 'function') renderStep3SubjectMappingTable();
      window._step3LastValidationResult = null;
    }
    window.moveSubjectToRight = moveSubjectToRight;

    function setScmSubjectFilter(key, value) {
      window._scmSubjectFilters[key] = value;
      ['All', '1', '2', '3'].forEach(k => {
        const btn = document.getElementById('scmFilterGrade' + k);
        if (!btn) return;
        const targetVal = k === 'All' ? 'all' : (k + '학년');
        if (window._scmSubjectFilters.grade === targetVal) {
          btn.className = 'px-2 py-0.5 rounded font-black bg-slate-700 text-white shadow-2xs';
        } else {
          btn.className = 'px-2 py-0.5 rounded font-medium text-slate-600 hover:text-slate-900';
        }
      });
      renderScmModal();
    }
    window.setScmSubjectFilter = setScmSubjectFilter;

    function resetScmSubjectFilters() {
      window._scmSubjectFilters = {
      grade: 'all',
      type: 'all',
      catStatus: 'unmapped',
      search: ''
    };
      const searchInput = document.getElementById('scmFilterSearch');
      if (searchInput) searchInput.value = '';
      const filterType = document.getElementById('scmFilterType');
      if (filterType) filterType.value = 'all';
      const filterCatStatus = document.getElementById('scmFilterCatStatus');
      if (filterCatStatus) filterCatStatus.value = 'unmapped';
      ['All', '1', '2', '3'].forEach(k => {
        const btn = document.getElementById('scmFilterGrade' + k);
        if (!btn) return;
        if (k === 'All') {
          btn.className = 'px-2 py-0.5 rounded font-black bg-slate-700 text-white shadow-2xs';
        } else {
          btn.className = 'px-2 py-0.5 rounded font-medium text-slate-600 hover:text-slate-900';
        }
      });
      window._scmHighlightedSubject = null;
      renderScmModal();
    }
    window.resetScmSubjectFilters = resetScmSubjectFilters;

    function clearScmSearch() {
      const searchInput = document.getElementById('scmFilterSearch');
      if (searchInput) searchInput.value = '';
      window._scmSubjectFilters.search = '';
      renderScmModal();
    }
    window.clearScmSearch = clearScmSearch;

    // Inline Category Form handling
    function toggleScmCategoryForm(show = true) {
      const wrapper = document.getElementById('scmCategoryFormWrapper');
      if (!wrapper) return;
      if (show) {
        document.getElementById('scmFormCatId').value = '';
        document.getElementById('scmFormName').value = '';
        document.getElementById('scmFormGrade').value = '전체';
        document.getElementById('scmFormSemester').value = 'all';
        document.getElementById('scmFormTitle').textContent = '새 교과군 등록';
        renderScmColorPicker('blue');
        const minRadio = document.querySelector('input[name="scmFormRuleType"][value="min"]');
        if (minRadio) minRadio.checked = true;
        updateScmFormRuleInputs();
        wrapper.classList.remove('hidden');
        document.getElementById('scmFormName')?.focus();
      } else {
        wrapper.classList.add('hidden');
      }
    }
    window.toggleScmCategoryForm = toggleScmCategoryForm;

    function openScmCategoryEditForm(catId) {
      const sData = getStep3Data();
      const cat = (sData.categories || []).find(c => c.id === catId);
      if (!cat) return;

      const wrapper = document.getElementById('scmCategoryFormWrapper');
      if (!wrapper) return;

      document.getElementById('scmFormCatId').value = cat.id;
      document.getElementById('scmFormName').value = cat.name;
      document.getElementById('scmFormGrade').value = cat.targetGrade || '전체';
      document.getElementById('scmFormSemester').value = cat.targetSemester || 'all';
      document.getElementById('scmFormTitle').textContent = '교과군 명칭 및 조건 수정: ' + cat.name;

      renderScmColorPicker(cat.color || 'blue');

      const radio = document.querySelector(`input[name="scmFormRuleType"][value="${cat.ruleType || 'min'}"]`);
      if (radio) radio.checked = true;

      window._scmFormCurRuleValues = {
        minCount: cat.minCredits ?? cat.minCount ?? 4,
        maxCount: cat.maxCredits ?? cat.maxCount ?? 12,
        minCredits: cat.minCredits ?? cat.minCount ?? 4,
        maxCredits: cat.maxCredits ?? cat.maxCount ?? 12
      };

      updateScmFormRuleInputs();
      wrapper.classList.remove('hidden');
      const nameInput = document.getElementById('scmFormName');
      if (nameInput) {
        nameInput.focus();
        nameInput.select();
      }
    }
    window.openScmCategoryEditForm = openScmCategoryEditForm;

    function quickRenameScmCategory(catId) {
      const sData = getStep3Data();
      const cat = (sData.categories || []).find(c => c.id === catId);
      if (!cat) return;

      const currentName = cat.name || '';
      const newName = prompt('[' + currentName + '] 교과군의 새로운 명칭을 입력하세요:', currentName);
      if (newName === null) return;
      const trimmed = newName.trim();
      if (!trimmed) {
        alert('교과군 명칭을 입력해주세요.');
        return;
      }
      if (trimmed === currentName) return;

      cat.name = trimmed;
      saveStep3Data(sData);
      renderScmModal();
      if (typeof renderAllGradesCurriculumTable === 'function') {
        renderAllGradesCurriculumTable();
      }
      // window._step3LastValidationResult = null;
    }
    window.quickRenameScmCategory = quickRenameScmCategory;

    function renderScmColorPicker(activeColor = 'blue') {
      window._scmFormCurColor = activeColor;
      const picker = document.getElementById('scmFormColorPicker');
      if (!picker) return;

      picker.innerHTML = Object.keys(STEP3_COLOR_SCHEMES).map(cKey => {
        const col = STEP3_COLOR_SCHEMES[cKey];
        const isSel = col.key === activeColor;
        return `
          <button type="button" onclick="window.selectScmColor('${col.key}')" class="px-2 py-0.5 rounded text-[10px] font-bold flex items-center gap-1 transition ${col.badge} ${isSel ? 'ring-2 ' + col.ring + ' font-black' : 'opacity-70'}">
            <span class="w-2 h-2 rounded-full ${col.dot}"></span>
            <span>${col.label}</span>
          </button>
        `;
      }).join('');
    }

    function selectScmColor(colorKey) {
      renderScmColorPicker(colorKey);
    }
    window.selectScmColor = selectScmColor;

    window._scmFormCurRuleValues = { minCount: 4, maxCount: 12, minCredits: 4, maxCredits: 12 };

    function updateScmFormRuleInputs() {
      const selectedRadio = document.querySelector('input[name="scmFormRuleType"]:checked');
      const rType = selectedRadio ? selectedRadio.value : 'min';
      const container = document.getElementById('scmFormRuleInputsContainer');
      if (!container) return;

      if (rType === 'none') {
        container.innerHTML = `<span class="text-xs font-bold text-slate-500 italic py-1">선택 조건 없음</span>`;
      } else if (rType === 'min') {
        container.innerHTML = `
          <span class="text-xs font-medium text-slate-700">최소</span>
          <input type="number" id="scmInputMinCount" value="${window._scmFormCurRuleValues.minCount ?? window._scmFormCurRuleValues.minCredits ?? 1}" min="1" max="20" oninput="window.updateScmFormPreview()" class="w-16 text-xs border border-indigo-300 rounded px-2 py-0.5 font-bold text-center">
          <span class="text-xs font-medium text-slate-700">개 이상</span>
        `;
      } else if (rType === 'max') {
        container.innerHTML = `
          <span class="text-xs font-medium text-slate-700">최대</span>
          <input type="number" id="scmInputMaxCount" value="${window._scmFormCurRuleValues.maxCount ?? window._scmFormCurRuleValues.maxCredits ?? 3}" min="1" max="20" oninput="window.updateScmFormPreview()" class="w-16 text-xs border border-indigo-300 rounded px-2 py-0.5 font-bold text-center">
          <span class="text-xs font-medium text-slate-700">개 이하</span>
        `;
      }

      updateScmFormPreview();
    }
    window.updateScmFormRuleInputs = updateScmFormRuleInputs;

    function updateScmFormPreview() {
      const selectedRadio = document.querySelector('input[name="scmFormRuleType"]:checked');
      const rType = selectedRadio ? selectedRadio.value : 'min';
      const grade = document.getElementById('scmFormGrade')?.value || '전체';
      const sem = document.getElementById('scmFormSemester')?.value || 'all';

      const minVal = parseInt(document.getElementById('scmInputMinCount')?.value || 4, 10);
      const maxVal = parseInt(document.getElementById('scmInputMaxCount')?.value || 12, 10);

      window._scmFormCurRuleValues = { minCount: minVal, maxCount: maxVal, minCredits: minVal, maxCredits: maxVal };

      const dummyCat = {
        targetGrade: grade,
        targetSemester: sem,
        ruleType: rType,
        minCredits: minVal,
        maxCredits: maxVal,
        minCount: minVal,
        maxCount: maxVal
      };

      const previewEl = document.getElementById('scmFormRuleSummaryPreview');
      if (previewEl) previewEl.textContent = formatStep3RuleDesc(dummyCat);
    }
    window.updateScmFormPreview = updateScmFormPreview;

    function showScmSaveNotice() {
      let toast = document.getElementById('scmSaveNoticeModalToast');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'scmSaveNoticeModalToast';
        toast.className = 'fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 z-[100000] px-6 py-3.5 bg-slate-900/95 text-white text-sm font-extrabold rounded-2xl shadow-2xl flex items-center gap-2.5 border border-slate-700/80 pointer-events-none transition-all duration-200 transform scale-95 opacity-0';
        document.body.appendChild(toast);
      }
      toast.innerHTML = '<span class="text-emerald-400 text-lg">✅</span> <span>저장되었습니다</span>';
      toast.classList.remove('opacity-0', 'scale-95');
      toast.classList.add('opacity-100', 'scale-100');

      if (window._scmSaveNoticeTimer) clearTimeout(window._scmSaveNoticeTimer);
      window._scmSaveNoticeTimer = setTimeout(() => {
        toast.classList.remove('opacity-100', 'scale-100');
        toast.classList.add('opacity-0', 'scale-95');
      }, 1000);
    }
    window.showScmSaveNotice = showScmSaveNotice;

    function saveScmCategoryFromForm() {
      const idInput = document.getElementById('scmFormCatId');
      const nameInput = document.getElementById('scmFormName');
      const gradeSelect = document.getElementById('scmFormGrade');
      const semSelect = document.getElementById('scmFormSemester');
      const selectedRadio = document.querySelector('input[name="scmFormRuleType"]:checked');

      const name = nameInput ? nameInput.value.trim() : '';
      if (!name) {
        alert('교과군 이름을 입력해주세요.');
        if (nameInput) nameInput.focus();
        return;
      }

      const catId = idInput?.value || ('cat_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4));
      const grade = gradeSelect ? gradeSelect.value : '전체';
      const sem = semSelect ? semSelect.value : 'all';
      const rType = selectedRadio ? selectedRadio.value : 'min';

      const minVal = parseInt(document.getElementById('scmInputMinCount')?.value || 1, 10);
      const maxVal = parseInt(document.getElementById('scmInputMaxCount')?.value || 3, 10);

      const sData = getStep3Data();
      if (!Array.isArray(sData.categories)) sData.categories = [];

      const newCat = {
        id: catId,
        name: name,
        color: window._scmFormCurColor || 'blue',
        targetGrade: grade,
        targetSemester: sem,
        ruleType: rType,
        minCredits: minVal,
        maxCredits: maxVal,
        minCount: minVal,
        maxCount: maxVal
      };

      const existingIdx = sData.categories.findIndex(c => c.id === catId);
      if (existingIdx >= 0) {
        sData.categories[existingIdx] = newCat;
      } else {
        sData.categories.push(newCat);
      }

      window._scmActiveCategoryId = catId;
      _excludedSubjectCache.clear();
      saveStep3Data(sData);

      // [요구사항] 저장 시 상세조정 화면을 닫지 않고 유지하며, '저장되었습니다' 알림창이 1초 나타났다 사라지도록 처리
      const titleEl = document.getElementById('scmFormTitle');
      if (titleEl) titleEl.textContent = '교과군 명칭 및 조건 수정: ' + name;
      renderScmModal();
      showScmSaveNotice();

      // 모달 화면이 즉각(0초) 닫히고 반응하도록 배경 재연산 및 전체시수표 갱신은 비동기 지연 실행
      setTimeout(() => {
        if (typeof renderAllGradesCurriculumTable === 'function') {
          renderAllGradesCurriculumTable();
        }
        // window._step3LastValidationResult = null;
      }, 16);
    }
    window.saveScmCategoryFromForm = saveScmCategoryFromForm;
    window.getStep3Data = getStep3Data;
    window.getAllCurriculumSubjectsForStep3 = getAllCurriculumSubjectsForStep3;
    window.runStep3Validation = runStep3Validation;

    // 학년별 1·2학기 선택과목을 교과군별 열로 묶어 '1,2학기 통합 배치표' 양식으로 엑셀 다운로드
    function exportCurriculumByCategoryExcel() {
      try {
        const curriculum = (typeof getAllGradesCurriculum === 'function') ? getAllGradesCurriculum() : [];
        // 구분 === '선택'인 과목만 포함 (개설/폐강 여부 상관없이 전부 포함)
        const electives = curriculum.filter(c => c && c.subject && String(c.category || '').trim() === '선택');

        const acadYearStr = MultiState?.activeAcademicYear || '2027학년도';
        const sData = (typeof getStep3Data === 'function') ? getStep3Data() : { categories: [] };
        const allCategories = Array.isArray(sData.categories) ? sData.categories : [];

        const pastelGroupThemes = [
          { headerBg: 'DBEAFE', headerText: '1E40AF', subBg: 'EFF6FF', subText: '1E40AF', border: '93C5FD' },
          { headerBg: 'CCFBF1', headerText: '0F766E', subBg: 'F0FDFA', subText: '0F766E', border: '5EEAD4' },
          { headerBg: 'EDE9FE', headerText: '5B21B6', subBg: 'F5F3FF', subText: '5B21B6', border: 'C4B5FD' },
          { headerBg: 'FFEDD5', headerText: '9A3412', subBg: 'FFF7ED', subText: '9A3412', border: 'FDBA74' },
          { headerBg: 'FEF3C7', headerText: '92400E', subBg: 'FFFBEB', subText: '92400E', border: 'FCD34D' },
          { headerBg: 'FFE4E6', headerText: '9F1239', subBg: 'FFF1F2', subText: '9F1239', border: 'FDA4AF' },
          { headerBg: 'E0E7FF', headerText: '3730A3', subBg: 'EEF2FF', subText: '3730A3', border: 'A5B4FC' },
          { headerBg: 'D1FAE5', headerText: '065F46', subBg: 'ECFDF5', subText: '065F46', border: '6EE7B7' }
        ];

        const softBorder = {
          top: { style: 'thin', color: { rgb: 'CBD5E1' } },
          bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
          left: { style: 'thin', color: { rgb: 'CBD5E1' } },
          right: { style: 'thin', color: { rgb: 'CBD5E1' } }
        };

        const wb = XLSX.utils.book_new();
        const targetGrades = ['1학년', '2학년', '3학년'].filter(g => electives.some(c => c.grade === g));

        targetGrades.forEach(gradeStr => {
          const gradeElectives = electives.filter(c => c.grade === gradeStr);

          // 이 학년의 과목들이 매핑된 교과군 ID 집합 확인
          const usedCatIds = new Set();
          let hasUnassigned = false;

          gradeElectives.forEach(c => {
            const catId = (typeof getSubjectCategory === 'function') ? getSubjectCategory(c.subject, gradeStr) : null;
            if (catId && allCategories.some(cat => cat.id === catId)) {
              usedCatIds.add(catId);
            } else {
              hasUnassigned = true;
            }
          });

          // 해당 학년에 적용되는 교과군 목록 구성 (전체/해당 학년 대상 교과군 + 실제 배정된 교과군)
          const colCategories = allCategories.filter(cat =>
            !cat.targetGrade || cat.targetGrade === '전체' || cat.targetGrade === gradeStr || usedCatIds.has(cat.id)
          ).map(cat => ({ id: cat.id, name: cat.name }));

          if (hasUnassigned || colCategories.length === 0) {
            colCategories.push({ id: '__unassigned__', name: '미지정' });
          }

          const totalCols = Math.max(colCategories.length, 1);

          // 학기별·교과군별 순수 과목명 배열(중복 제거) 생성 함수
          const buildSemesterGroups = (semNum) => {
            const semItems = gradeElectives.filter(c => Number(c.semester) === semNum);
            return colCategories.map(colCat => {
              const subjList = [];
              const seenNorm = new Set();

              semItems.forEach(c => {
                const mappedCatId = (typeof getSubjectCategory === 'function') ? getSubjectCategory(c.subject, gradeStr) : null;
                const effectiveCatId = (mappedCatId && allCategories.some(cat => cat.id === mappedCatId))
                  ? mappedCatId
                  : '__unassigned__';

                if (effectiveCatId !== colCat.id) return;

                const cleanSubj = String(
                  c.baseSubject ||
                  (typeof getBaseSubjectName === 'function' ? getBaseSubjectName(c.subject) : c.subject) ||
                  c.subject ||
                  ''
                ).trim();
                if (!cleanSubj) return;

                const normKey = (typeof normalizeSubject === 'function')
                  ? normalizeSubject(cleanSubj)
                  : cleanSubj.replace(/\s+/g, '');
                if (!seenNorm.has(normKey)) {
                  seenNorm.add(normKey);
                  subjList.push(cleanSubj);
                }
              });

              return subjList;
            });
          };

          const groups1 = buildSemesterGroups(1);
          const groups2 = buildSemesterGroups(2);
          const totalSem1Count = groups1.reduce((acc, g) => acc + g.length, 0);
          const totalSem2Count = groups2.reduce((acc, g) => acc + g.length, 0);

          const rows = [];
          const merges = [];
          const rowHeights = [];

          // Row 0: Sheet Title
          const titleRow = [`${acadYearStr} ${gradeStr} 1·2학기 교과군별 선택과목 편제표`];
          for (let c = 1; c < totalCols; c++) titleRow.push('');
          rows.push(titleRow);
          merges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: totalCols - 1 } });
          rowHeights.push({ hpt: 34 });

          // Row 1: Subtitle
          const subTitleRow = [`출력일시: ${new Date().toLocaleString()}`];
          for (let c = 1; c < totalCols; c++) subTitleRow.push('');
          rows.push(subTitleRow);
          merges.push({ s: { r: 1, c: 0 }, e: { r: 1, c: totalCols - 1 } });
          rowHeights.push({ hpt: 20 });

          // Row 2: Spacer
          rows.push([]);
          rowHeights.push({ hpt: 10 });

          // --- SECTION 1: 1학기 교과군별 선택과목 편제표 ---
          const sem1BannerR = rows.length;
          const sem1BannerText = `📘 [1학기] 교과군별 선택과목 편제표 (총 ${colCategories.length}개 교과군 / ${totalSem1Count}과목)`;
          const sem1BannerRow = [sem1BannerText];
          for (let c = 1; c < totalCols; c++) sem1BannerRow.push('');
          rows.push(sem1BannerRow);
          merges.push({ s: { r: sem1BannerR, c: 0 }, e: { r: sem1BannerR, c: totalCols - 1 } });
          rowHeights.push({ hpt: 26 });

          // 1학기 교과군 헤더행
          const sem1HeaderR = rows.length;
          const sem1HeaderRow = colCategories.map(cat => cat.name);
          rows.push(sem1HeaderRow);
          rowHeights.push({ hpt: 28 });

          // 1학기 과목 데이터행들
          const maxLen1 = groups1.length > 0 ? Math.max(...groups1.map(g => g.length), 0) : 0;
          const sem1DataStartR = rows.length;
          const len1 = Math.max(maxLen1, 1);
          for (let r = 0; r < len1; r++) {
            const row = [];
            for (let gIdx = 0; gIdx < totalCols; gIdx++) {
              if (totalSem1Count === 0) {
                row.push(r === 0 && gIdx === 0 ? '(1학기 선택과목 데이터 없음)' : '');
              } else {
                row.push((groups1[gIdx] && groups1[gIdx][r]) ? groups1[gIdx][r] : '');
              }
            }
            rows.push(row);
            rowHeights.push({ hpt: 24 });
          }

          // Section Spacer between Sem 1 and Sem 2 (2행)
          rows.push([]);
          rowHeights.push({ hpt: 14 });
          rows.push([]);
          rowHeights.push({ hpt: 10 });

          // --- SECTION 2: 2학기 교과군별 선택과목 편제표 ---
          const sem2BannerR = rows.length;
          const sem2BannerText = `📗 [2학기] 교과군별 선택과목 편제표 (총 ${colCategories.length}개 교과군 / ${totalSem2Count}과목)`;
          const sem2BannerRow = [sem2BannerText];
          for (let c = 1; c < totalCols; c++) sem2BannerRow.push('');
          rows.push(sem2BannerRow);
          merges.push({ s: { r: sem2BannerR, c: 0 }, e: { r: sem2BannerR, c: totalCols - 1 } });
          rowHeights.push({ hpt: 26 });

          // 2학기 교과군 헤더행
          const sem2HeaderR = rows.length;
          const sem2HeaderRow = colCategories.map(cat => cat.name);
          rows.push(sem2HeaderRow);
          rowHeights.push({ hpt: 28 });

          // 2학기 과목 데이터행들
          const maxLen2 = groups2.length > 0 ? Math.max(...groups2.map(g => g.length), 0) : 0;
          const sem2DataStartR = rows.length;
          const len2 = Math.max(maxLen2, 1);
          for (let r = 0; r < len2; r++) {
            const row = [];
            for (let gIdx = 0; gIdx < totalCols; gIdx++) {
              if (totalSem2Count === 0) {
                row.push(r === 0 && gIdx === 0 ? '(2학기 선택과목 데이터 없음)' : '');
              } else {
                row.push((groups2[gIdx] && groups2[gIdx][r]) ? groups2[gIdx][r] : '');
              }
            }
            rows.push(row);
            rowHeights.push({ hpt: 24 });
          }

          const ws = XLSX.utils.aoa_to_sheet(rows);
          ws['!merges'] = merges;
          ws['!rows'] = rowHeights;

          // 열 너비 설정 (교과군 명칭이나 과목명 길이에 맞춰 최소 22 이상 자동 조절)
          const getVisualWidth = (str) => {
            if (!str) return 0;
            let w = 0;
            for (let i = 0; i < str.length; i++) {
              w += str.charCodeAt(i) > 127 ? 2 : 1;
            }
            return w;
          };
          ws['!cols'] = colCategories.map((cat, gIdx) => {
            let maxW = getVisualWidth(cat.name);
            (groups1[gIdx] || []).forEach(s => { maxW = Math.max(maxW, getVisualWidth(s)); });
            (groups2[gIdx] || []).forEach(s => { maxW = Math.max(maxW, getVisualWidth(s)); });
            return { wch: Math.max(22, maxW + 6) };
          });

          // Styling Title & Subtitle
          ExcelStyler.setRange(ws, 0, 0, 0, totalCols - 1, {
            font: { name: ExcelStyler.fontFamily, sz: 14, bold: true, color: { rgb: '1E3A8A' } },
            fill: { fgColor: { rgb: 'EEF2FF' } },
            alignment: { horizontal: 'center', vertical: 'center' },
            border: softBorder
          });
          ExcelStyler.setRange(ws, 1, 0, 1, totalCols - 1, {
            font: { name: ExcelStyler.fontFamily, sz: 9.5, color: { rgb: '64748B' } },
            fill: { fgColor: { rgb: 'F8FAFC' } },
            alignment: { horizontal: 'center', vertical: 'center' },
            border: softBorder
          });

          // Styling Section 1 Banner
          ExcelStyler.setRange(ws, sem1BannerR, 0, sem1BannerR, totalCols - 1, {
            font: { name: ExcelStyler.fontFamily, sz: 11, bold: true, color: { rgb: '1E3A8A' } },
            fill: { fgColor: { rgb: 'E0E7FF' } },
            alignment: { horizontal: 'left', vertical: 'center', indent: 1 },
            border: softBorder
          });

          // Styling Section 1 Headers
          for (let gIdx = 0; gIdx < totalCols; gIdx++) {
            const gTheme = pastelGroupThemes[gIdx % pastelGroupThemes.length];
            ExcelStyler.setCell(ws, sem1HeaderR, gIdx, {
              font: { name: ExcelStyler.fontFamily, sz: 10, bold: true, color: { rgb: gTheme.headerText } },
              fill: { fgColor: { rgb: gTheme.headerBg } },
              alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
              border: {
                top: { style: 'medium', color: { rgb: gTheme.border } },
                bottom: { style: 'medium', color: { rgb: gTheme.border } },
                left: { style: 'thin', color: { rgb: 'CBD5E1' } },
                right: { style: 'thin', color: { rgb: 'CBD5E1' } }
              }
            });
          }

          // Styling Section 1 Data Cells
          for (let r = 0; r < len1; r++) {
            const isEven = r % 2 === 1;
            for (let gIdx = 0; gIdx < totalCols; gIdx++) {
              const val = (groups1[gIdx] && groups1[gIdx][r]) ? groups1[gIdx][r] : '';
              ExcelStyler.setCell(ws, sem1DataStartR + r, gIdx, {
                font: { name: ExcelStyler.fontFamily, sz: 10, bold: !!val, color: { rgb: val ? '0F172A' : '94A3B8' } },
                fill: { fgColor: { rgb: isEven ? 'F8FAFC' : 'FFFFFF' } },
                alignment: { horizontal: 'center', vertical: 'center' },
                border: softBorder
              });
            }
          }

          // Styling Section 2 Banner
          ExcelStyler.setRange(ws, sem2BannerR, 0, sem2BannerR, totalCols - 1, {
            font: { name: ExcelStyler.fontFamily, sz: 11, bold: true, color: { rgb: '065F46' } },
            fill: { fgColor: { rgb: 'DCFCE7' } },
            alignment: { horizontal: 'left', vertical: 'center', indent: 1 },
            border: softBorder
          });

          // Styling Section 2 Headers
          for (let gIdx = 0; gIdx < totalCols; gIdx++) {
            const gTheme = pastelGroupThemes[gIdx % pastelGroupThemes.length];
            ExcelStyler.setCell(ws, sem2HeaderR, gIdx, {
              font: { name: ExcelStyler.fontFamily, sz: 10, bold: true, color: { rgb: gTheme.headerText } },
              fill: { fgColor: { rgb: gTheme.headerBg } },
              alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
              border: {
                top: { style: 'medium', color: { rgb: gTheme.border } },
                bottom: { style: 'medium', color: { rgb: gTheme.border } },
                left: { style: 'thin', color: { rgb: 'CBD5E1' } },
                right: { style: 'thin', color: { rgb: 'CBD5E1' } }
              }
            });
          }

          // Styling Section 2 Data Cells
          for (let r = 0; r < len2; r++) {
            const isEven = r % 2 === 1;
            for (let gIdx = 0; gIdx < totalCols; gIdx++) {
              const val = (groups2[gIdx] && groups2[gIdx][r]) ? groups2[gIdx][r] : '';
              ExcelStyler.setCell(ws, sem2DataStartR + r, gIdx, {
                font: { name: ExcelStyler.fontFamily, sz: 10, bold: !!val, color: { rgb: val ? '0F172A' : '94A3B8' } },
                fill: { fgColor: { rgb: isEven ? 'F8FAFC' : 'FFFFFF' } },
                alignment: { horizontal: 'center', vertical: 'center' },
                border: softBorder
              });
            }
          }

          const sheetName = `${gradeStr}_1,2학기_교과군별편제표`.substring(0, 31);
          XLSX.utils.book_append_sheet(wb, ws, sheetName);
        });

        // 전체 등록 교과군별 선택과목 마스터 배정표 시트 추가 (편제표 미등록 시에도 항상 다운로드 가능)
        const allPool = (typeof getAllCurriculumSubjectsForStep3 === 'function') ? getAllCurriculumSubjectsForStep3() : [];
        const masterTotalCols = 7;
        const masterRows = [];
        const masterMerges = [];
        const masterRowHeights = [];

        // Row 0: Title
        const mTitleRow = [`[${acadYearStr}] 교과군별 선택과목 전체 목록`];
        for (let c = 1; c < masterTotalCols; c++) mTitleRow.push('');
        masterRows.push(mTitleRow);
        masterMerges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: masterTotalCols - 1 } });
        masterRowHeights.push({ hpt: 34 });

        // Row 1: Subtitle
        const seenMasterSubj = new Set();
        // 교과군 순서대로 정렬하여 깔끔하게 정리 (미지정은 맨 뒤로)
        const sortedForExport = [...allPool].filter(item => {
          const cleanS = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(item.subject) : String(item.subject || '').trim();
          if (!cleanS || seenMasterSubj.has(cleanS)) return false;
          seenMasterSubj.add(cleanS);
          return true;
        }).sort((a, b) => {
          const catA = (typeof getSubjectCategory === 'function') ? allCategories.find(c => c.id === getSubjectCategory(a.subject, a.grade)) : null;
          const catB = (typeof getSubjectCategory === 'function') ? allCategories.find(c => c.id === getSubjectCategory(b.subject, b.grade)) : null;
          if (catA && !catB) return -1;
          if (!catA && catB) return 1;
          const ca = catA ? catA.name : '미지정';
          const cb = catB ? catB.name : '미지정';
          if (ca !== cb) return ca.localeCompare(cb, 'ko');
          return String(a.subject || '').localeCompare(String(b.subject || ''), 'ko');
        });

        const mSubTitleRow = [`출력일시: ${new Date().toLocaleString()} | 총 등록 교과군: ${allCategories.length}개 | 총 과목 수: ${sortedForExport.length}과목`];
        for (let c = 1; c < masterTotalCols; c++) mSubTitleRow.push('');
        masterRows.push(mSubTitleRow);
        masterMerges.push({ s: { r: 1, c: 0 }, e: { r: 1, c: masterTotalCols - 1 } });
        masterRowHeights.push({ hpt: 20 });

        // Row 2: Spacer
        masterRows.push([]);
        masterRowHeights.push({ hpt: 10 });

        // Row 3: Section Banner
        const masterBannerR = masterRows.length;
        const mBannerRow = [`📋 교과군별 선택과목 배정 현황 (2022 개정 교육과정 기본 + 학교 개설 과목)`];
        for (let c = 1; c < masterTotalCols; c++) mBannerRow.push('');
        masterRows.push(mBannerRow);
        masterMerges.push({ s: { r: masterBannerR, c: 0 }, e: { r: masterBannerR, c: masterTotalCols - 1 } });
        masterRowHeights.push({ hpt: 26 });

        // Row 4: Table Header
        const masterHeaderR = masterRows.length;
        masterRows.push(['순번', '소속 교과군', '과목명', '과목 구분', '개설 학년·학기', '교과군 이수 조건', '데이터 출처']);
        masterRowHeights.push({ hpt: 28 });

        // Data Rows
        const masterDataStartR = masterRows.length;
        const masterRowMeta = [];
        let mIdx = 1;

        if (sortedForExport.length === 0) {
          const emptyRow = ['(등록된 선택과목 데이터가 없습니다)', '', '', '', '', '', ''];
          masterRows.push(emptyRow);
          masterMerges.push({ s: { r: masterDataStartR, c: 0 }, e: { r: masterDataStartR, c: masterTotalCols - 1 } });
          masterRowHeights.push({ hpt: 28 });
          masterRowMeta.push({ isEmpty: true });
        } else {
          let prevCatKey = null;
          sortedForExport.forEach(item => {
            const catId = (typeof getSubjectCategory === 'function') ? getSubjectCategory(item.subject, item.grade) : null;
            const catIndex = catId ? allCategories.findIndex(c => c.id === catId) : -1;
            const catObj = catIndex >= 0 ? allCategories[catIndex] : null;
            const catName = catObj ? catObj.name : '미지정';
            const catKey = catObj ? catObj.id : '__unassigned__';
            const isGroupStart = prevCatKey !== null && prevCatKey !== catKey;
            prevCatKey = catKey;

            const srcLabel = item.source === 'curriculum'
              ? '전체 시수종합'
              : (item.source === 'neisCurriculum'
                ? 'NEIS 편성표'
                : (item.source === 'master2022' ? '2022 개정 기본' : '사전 데이터/기타'));

            const gradeSemLabel = item.grade === '선택과목'
              ? '전체(선택과목)'
              : (item.semester ? `${item.grade} ${item.semester}학기` : String(item.grade || '-'));

            const ruleDesc = catObj ? formatStep3RuleDesc(catObj) : '이수 조건 미설정';

            masterRows.push([
              mIdx++,
              catName,
              item.subject,
              item.subjectType || '-',
              gradeSemLabel,
              ruleDesc,
              srcLabel
            ]);
            masterRowHeights.push({ hpt: ruleDesc.length > 28 ? 32 : 24 });
            masterRowMeta.push({
              catIndex,
              isUnassigned: !catObj,
              isGroupStart,
              subjectType: item.subjectType || '-'
            });
          });
        }

        const wsMaster = XLSX.utils.aoa_to_sheet(masterRows);
        wsMaster['!merges'] = masterMerges;
        wsMaster['!rows'] = masterRowHeights;

        // AutoFilter on header + data
        const masterEndR = masterDataStartR + Math.max(sortedForExport.length, 1) - 1;
        if (sortedForExport.length > 0) {
          wsMaster['!autofilter'] = {
            ref: XLSX.utils.encode_range({ s: { r: masterHeaderR, c: 0 }, e: { r: masterEndR, c: masterTotalCols - 1 } })
          };
        }

        // 열 너비 자동 계산 (한글 전각 2, 영문/숫자 1 기준)
        const getMasterVisualWidth = (str) => {
          if (!str) return 0;
          const s = String(str);
          let w = 0;
          for (let i = 0; i < s.length; i++) {
            w += s.charCodeAt(i) > 127 ? 2 : 1;
          }
          return w;
        };
        const minMasterColWidths = [8, 22, 26, 14, 18, 30, 16];
        wsMaster['!cols'] = minMasterColWidths.map((minW, cIdx) => {
          let maxW = getMasterVisualWidth(masterRows[masterHeaderR][cIdx]);
          for (let r = masterDataStartR; r <= masterEndR; r++) {
            maxW = Math.max(maxW, getMasterVisualWidth(masterRows[r]?.[cIdx]));
          }
          return { wch: Math.min(48, Math.max(minW, maxW + 5)) };
        });

        // Styling Title & Subtitle (다른 탭과 통일된 Indigo/Slate 톤)
        ExcelStyler.setRange(wsMaster, 0, 0, 0, masterTotalCols - 1, {
          font: { name: ExcelStyler.fontFamily, sz: 14, bold: true, color: { rgb: '1E3A8A' } },
          fill: { fgColor: { rgb: 'EEF2FF' } },
          alignment: { horizontal: 'center', vertical: 'center' },
          border: softBorder
        });
        ExcelStyler.setRange(wsMaster, 1, 0, 1, masterTotalCols - 1, {
          font: { name: ExcelStyler.fontFamily, sz: 9.5, color: { rgb: '64748B' } },
          fill: { fgColor: { rgb: 'F8FAFC' } },
          alignment: { horizontal: 'center', vertical: 'center' },
          border: softBorder
        });

        // Styling Section Banner
        ExcelStyler.setRange(wsMaster, masterBannerR, 0, masterBannerR, masterTotalCols - 1, {
          font: { name: ExcelStyler.fontFamily, sz: 11, bold: true, color: { rgb: '1E3A8A' } },
          fill: { fgColor: { rgb: 'E0E7FF' } },
          alignment: { horizontal: 'left', vertical: 'center', indent: 1 },
          border: softBorder
        });

        // Styling Table Header
        for (let c = 0; c < masterTotalCols; c++) {
          ExcelStyler.setCell(wsMaster, masterHeaderR, c, {
            font: { name: ExcelStyler.fontFamily, sz: 10.5, bold: true, color: { rgb: '1E3A8A' } },
            fill: { fgColor: { rgb: 'DBEAFE' } },
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
            border: {
              top: { style: 'medium', color: { rgb: '60A5FA' } },
              bottom: { style: 'medium', color: { rgb: '1E40AF' } },
              left: { style: 'thin', color: { rgb: 'CBD5E1' } },
              right: { style: 'thin', color: { rgb: 'CBD5E1' } }
            }
          });
        }

        // Styling Data Rows
        const unassignedTheme = { headerBg: 'F1F5F9', headerText: '64748B', subBg: 'F8FAFC', subText: '64748B', border: 'CBD5E1' };
        masterRowMeta.forEach((meta, idx) => {
          const r = masterDataStartR + idx;
          const isLastRow = idx === masterRowMeta.length - 1;

          if (meta.isEmpty) {
            ExcelStyler.setRange(wsMaster, r, 0, r, masterTotalCols - 1, {
              font: { name: ExcelStyler.fontFamily, sz: 10, color: { rgb: '94A3B8' } },
              fill: { fgColor: { rgb: 'FFFFFF' } },
              alignment: { horizontal: 'center', vertical: 'center' },
              border: softBorder
            });
            return;
          }

          const isEven = idx % 2 === 1;
          const rowBg = isEven ? 'F8FAFC' : 'FFFFFF';
          const catTheme = meta.isUnassigned
            ? unassignedTheme
            : pastelGroupThemes[meta.catIndex % pastelGroupThemes.length];

          const topBorder = meta.isGroupStart
            ? { style: 'medium', color: { rgb: '94A3B8' } }
            : { style: 'thin', color: { rgb: 'CBD5E1' } };
          const bottomBorder = isLastRow
            ? { style: 'medium', color: { rgb: '64748B' } }
            : { style: 'thin', color: { rgb: 'CBD5E1' } };

          for (let c = 0; c < masterTotalCols; c++) {
            const cellBorder = {
              top: topBorder,
              bottom: bottomBorder,
              left: { style: 'thin', color: { rgb: 'CBD5E1' } },
              right: { style: 'thin', color: { rgb: 'CBD5E1' } }
            };

            if (c === 0) {
              // 순번
              ExcelStyler.setCell(wsMaster, r, c, {
                font: { name: ExcelStyler.fontFamily, sz: 9.5, color: { rgb: '475569' } },
                fill: { fgColor: { rgb: rowBg } },
                alignment: { horizontal: 'center', vertical: 'center' },
                border: cellBorder
              });
            } else if (c === 1) {
              // 소속 교과군 (파스텔 배지 톤)
              ExcelStyler.setCell(wsMaster, r, c, {
                font: { name: ExcelStyler.fontFamily, sz: 10, bold: true, color: { rgb: catTheme.headerText } },
                fill: { fgColor: { rgb: catTheme.subBg } },
                alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
                border: cellBorder
              });
            } else if (c === 2) {
              // 과목명
              ExcelStyler.setCell(wsMaster, r, c, {
                font: { name: ExcelStyler.fontFamily, sz: 10, bold: true, color: { rgb: '0F172A' } },
                fill: { fgColor: { rgb: rowBg } },
                alignment: { horizontal: 'left', vertical: 'center', indent: 1 },
                border: cellBorder
              });
            } else if (c === 3) {
              // 과목 구분
              const isCommonType = meta.subjectType === '공통';
              const isCareerType = String(meta.subjectType).includes('진로');
              const isFusionType = String(meta.subjectType).includes('융합');
              const typeColor = isCommonType ? '475569' : (isCareerType ? '0F766E' : (isFusionType ? '6D28D9' : '1E40AF'));
              ExcelStyler.setCell(wsMaster, r, c, {
                font: { name: ExcelStyler.fontFamily, sz: 9.5, bold: !isCommonType, color: { rgb: typeColor } },
                fill: { fgColor: { rgb: rowBg } },
                alignment: { horizontal: 'center', vertical: 'center' },
                border: cellBorder
              });
            } else if (c === 4) {
              // 개설 학년·학기
              ExcelStyler.setCell(wsMaster, r, c, {
                font: { name: ExcelStyler.fontFamily, sz: 9.5, color: { rgb: '334155' } },
                fill: { fgColor: { rgb: rowBg } },
                alignment: { horizontal: 'center', vertical: 'center' },
                border: cellBorder
              });
            } else if (c === 5) {
              // 교과군 이수 조건
              ExcelStyler.setCell(wsMaster, r, c, {
                font: { name: ExcelStyler.fontFamily, sz: 9.5, color: { rgb: meta.isUnassigned ? '94A3B8' : '1E293B' } },
                fill: { fgColor: { rgb: rowBg } },
                alignment: { horizontal: 'left', vertical: 'center', indent: 1, wrapText: true },
                border: cellBorder
              });
            } else {
              // 데이터 출처
              ExcelStyler.setCell(wsMaster, r, c, {
                font: { name: ExcelStyler.fontFamily, sz: 9, color: { rgb: '64748B' } },
                fill: { fgColor: { rgb: rowBg } },
                alignment: { horizontal: 'center', vertical: 'center' },
                border: cellBorder
              });
            }
          }
        });

        XLSX.utils.book_append_sheet(wb, wsMaster, '교과군별_선택과목_전체목록');

        const fileName = buildExportFileName('교과군별 선택과목 편제표', 'xlsx');
        window.saveExcelFile(wb, fileName);
      } catch (err) {
        console.error('exportCurriculumByCategoryExcel error:', err);
        alert('교과군별 선택과목 엑셀 다운로드 중 오류가 발생했습니다: ' + (err.message || err));
      }
    }
    window.exportCurriculumByCategoryExcel = exportCurriculumByCategoryExcel;

    // Subtab switching
    function switchStep3SubTab(tabName) {
      _step3ActiveSubTab = tabName;

      const btnResults = document.getElementById('step3SubTabBtnResults');
      const btnCategories = document.getElementById('step3SubTabBtnCategories');
      const btnMappings = document.getElementById('step3SubTabBtnMappings');

      const viewResults = document.getElementById('step3SubViewResults');
      const viewCategories = document.getElementById('step3SubViewCategories');
      const viewMappings = document.getElementById('step3SubViewMappings');

      const activeBtnCls = ['bg-white', 'text-indigo-700', 'shadow-xs', 'ring-1', 'ring-slate-200', 'font-black'];
      const inactiveBtnCls = ['text-slate-600', 'font-bold', 'hover:text-slate-900'];

      [btnResults, btnCategories, btnMappings].forEach(b => {
        if (b) {
          b.classList.remove(...activeBtnCls);
          b.classList.add(...inactiveBtnCls);
        }
      });

      if (viewResults) viewResults.classList.add('hidden');
      if (viewCategories) viewCategories.classList.add('hidden');
      if (viewMappings) viewMappings.classList.add('hidden');

      if (tabName === 'results') {
        if (btnResults) {
          btnResults.classList.remove(...inactiveBtnCls);
          btnResults.classList.add(...activeBtnCls);
        }
        if (viewResults) viewResults.classList.remove('hidden');
      } else if (tabName === 'categories') {
        if (btnCategories) {
          btnCategories.classList.remove(...inactiveBtnCls);
          btnCategories.classList.add(...activeBtnCls);
        }
        if (viewCategories) viewCategories.classList.remove('hidden');
      } else if (tabName === 'mappings') {
        if (btnMappings) {
          btnMappings.classList.remove(...inactiveBtnCls);
          btnMappings.classList.add(...activeBtnCls);
        }
        if (viewMappings) viewMappings.classList.remove('hidden');
      }

      renderStep3UI();
    }
    window.switchStep3SubTab = switchStep3SubTab;

    // Filter updates
    function setStep3ResultFilter(key, value) {
      _step3ResultFilters[key] = value;
      renderStep3ValidationResults();
    }
    window.setStep3ResultFilter = setStep3ResultFilter;

    function clearSearchInput(inputId) {
      const el = document.getElementById(inputId);
      if (!el) return;
      el.value = '';
      el.dispatchEvent(new Event('input', { bubbles: true }));
    }
    window.clearSearchInput = clearSearchInput;

    function setStep3MappingFilter(key, value) {
      _step3MappingFilters[key] = value;
      renderStep3SubjectMappingTable();
    }
    window.setStep3MappingFilter = setStep3MappingFilter;

    // Main Render for Step 3
    function renderStep3StandbyUI() {
      const sData = getStep3Data();
      const categories = sData.categories || [];
      const { grade3Students } = getStep3StudentsData();
      const candidateCount = grade3Students?.length || 0;

      const totalEl = document.getElementById('step3StatTotalStudents');
      const gradeDetailEl = document.getElementById('step3StatGradeDetail');
      const passEl = document.getElementById('step3StatPassStudents');
      const passRateEl = document.getElementById('step3StatPassRate');
      const violEl = document.getElementById('step3StatViolatedStudents');
      const violRateEl = document.getElementById('step3StatViolatedRate');
      const catCountEl = document.getElementById('step3StatCategoryCount');
      const unmappedNoticeEl = document.getElementById('step3StatUnmappedNotice');

      if (totalEl) totalEl.textContent = candidateCount > 0 ? candidateCount : '-';
      if (gradeDetailEl) gradeDetailEl.textContent = '(3학년 대상)';
      if (passEl) passEl.textContent = '-';
      if (passRateEl) passRateEl.textContent = '(대기 중)';
      if (violEl) violEl.textContent = '-';
      if (violRateEl) violRateEl.textContent = '(대기 중)';
      if (catCountEl) catCountEl.textContent = categories.length;
      if (unmappedNoticeEl) unmappedNoticeEl.textContent = '점검 대기';

      const standbyCard = document.getElementById('step3StandbyCard');
      const mainContainer = document.getElementById('step3ResultsMainContainer');
      if (standbyCard) standbyCard.classList.remove('hidden');
      if (mainContainer) mainContainer.classList.add('hidden');
    }
    window.renderStep3StandbyUI = renderStep3StandbyUI;

    function renderStep3UI() {
      const sData = getStep3Data();
      const categories = sData.categories || [];
      const acadYear = MultiState?.activeAcademicYear || '2027학년도';

      const yearBadge = document.getElementById('step3ActiveYearBadge');
      if (yearBadge) yearBadge.textContent = acadYear;

      const standbyCard = document.getElementById('step3StandbyCard');
      const mainContainer = document.getElementById('step3ResultsMainContainer');

      if (!window._step3LastValidationResult) {
        restoreStep3ValidationResultFromState();
      }

      if (!window._step3LastValidationResult) {
        // 아직 '점검 시작' 버튼을 누르지 않은 상태: 점검 대기 안내 화면 렌더링
        renderStep3StandbyUI();
        return;
      }

      if (standbyCard) standbyCard.classList.add('hidden');
      if (mainContainer) mainContainer.classList.remove('hidden');

      const val = window._step3LastValidationResult;

      const totalEl = document.getElementById('step3StatTotalStudents');
      const gradeDetailEl = document.getElementById('step3StatGradeDetail');
      const passEl = document.getElementById('step3StatPassStudents');
      const passRateEl = document.getElementById('step3StatPassRate');
      const violEl = document.getElementById('step3StatViolatedStudents');
      const violRateEl = document.getElementById('step3StatViolatedRate');
      const catCountEl = document.getElementById('step3StatCategoryCount');
      const unmappedNoticeEl = document.getElementById('step3StatUnmappedNotice');

      if (totalEl) totalEl.textContent = val.totalCount;
      if (gradeDetailEl) gradeDetailEl.textContent = `(2학년 ${val.grade2Count}, 3학년 ${val.grade3Count})`;

      const needCount = val.needGuidanceCount !== undefined ? val.needGuidanceCount : val.violatedCount;
      const pRate = val.totalCount > 0 ? ((val.passedCount / val.totalCount) * 100).toFixed(0) : 0;
      const vRate = val.totalCount > 0 ? ((needCount / val.totalCount) * 100).toFixed(0) : 0;

      if (passEl) passEl.textContent = val.passedCount;
      if (passRateEl) passRateEl.textContent = `(${pRate}%)`;
      if (violEl) violEl.textContent = needCount;
      if (violRateEl) violRateEl.textContent = `(${vRate}% - 위반 ${val.violatedCount || 0}, 중복 ${val.duplicateCount || 0})`;

      if (catCountEl) catCountEl.textContent = categories.length;
      if (unmappedNoticeEl) {
        unmappedNoticeEl.textContent = val.unmappedSubjects.length > 0 
          ? `/ 미지정 ${val.unmappedSubjects.length}개 ⚠️`
          : '/ 미지정 0개';
      }

      const tabViolBadge = document.getElementById('step3TabViolatedBadge');
      const tabCatBadge = document.getElementById('step3TabCategoryBadge');
      const tabMapBadge = document.getElementById('step3TabMappingBadge');

      if (tabViolBadge) {
        const needCnt = val.needGuidanceCount !== undefined ? val.needGuidanceCount : val.violatedCount;
        tabViolBadge.textContent = `${needCnt}명 점검 필요`;
        tabViolBadge.className = needCnt > 0 
          ? 'px-1.5 py-0.2 rounded-full text-[10px] font-black bg-rose-100 text-rose-800'
          : 'px-1.5 py-0.2 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800';
      }
      if (tabCatBadge) tabCatBadge.textContent = categories.length;
      if (tabMapBadge) tabMapBadge.textContent = Object.keys(sData.mappings || {}).length + '과목';

      const warnBanner = document.getElementById('step3ResultsWarningBanner');
      const warnText = document.getElementById('step3ResultsWarningText');
      if (warnBanner && warnText) {
        const priorG2 = (typeof getPriorDataForGrade === 'function') ? getPriorDataForGrade('2학년') : null;
        const priorG3 = (typeof getPriorDataForGrade === 'function') ? getPriorDataForGrade('3학년') : null;
        const hasPriorData = !!((priorG2 && priorG2.students && priorG2.students.length > 0) || (priorG3 && priorG3.students && priorG3.students.length > 0));

        if (categories.length === 0) {
          warnText.textContent = '등록된 교과군이 없습니다. [1. 교과군 및 조건 등록/관리]에서 교과군과 제한 조건을 먼저 등록해주세요.';
          warnBanner.className = 'p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold flex items-center justify-between gap-2 shadow-2xs';
          warnBanner.classList.remove('hidden');
        } else if (val.unmappedSubjects.length > 0) {
          warnText.textContent = `교과군이 지정되지 않은 과목이 ${val.unmappedSubjects.length}개 있습니다 (${val.unmappedSubjects.slice(0, 4).join(', ')}...). [2. 과목별 교과군 지정 매핑]에서 교과군을 배정해주세요.`;
          warnBanner.className = 'p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-bold flex items-center justify-between gap-2 shadow-2xs';
          warnBanner.classList.remove('hidden');
        } else if (hasPriorData) {
          const g3PriorCount = (priorG3 && priorG3.students) ? priorG3.students.length : 0;
          const g2PriorCount = (priorG2 && priorG2.students) ? priorG2.students.length : 0;
          warnText.innerHTML = `<span class="flex items-center gap-1.5"><span class="text-sm">📌</span><span><b>사전 데이터 연동 완료:</b> 3학년 학생들의 2학년 1학기(교과학습발달상황 선택) 및 2학년 2학기(학생편성현황 선택) 과목이 검증에 정상 반영되고 있습니다.</span></span>`;
          warnBanner.className = 'p-3 rounded-xl bg-indigo-50/80 border border-indigo-200 text-indigo-950 text-xs font-bold flex items-center justify-between gap-2 shadow-2xs';
          warnBanner.classList.remove('hidden');
        } else {
          warnBanner.classList.add('hidden');
        }
      }

      if (_step3ActiveSubTab === 'results') {
        renderStep3ValidationResults();
      } else if (_step3ActiveSubTab === 'categories') {
        renderStep3CategoryList();
      } else if (_step3ActiveSubTab === 'mappings') {
        renderStep3SubjectMappingTable();
      }
    }
    window.renderStep3UI = renderStep3UI;

    function renderStep3ValidationResults() {
      const val = window._step3LastValidationResult;
      if (!val) return;

      const sData = getStep3Data();
      const categories = sData.categories || [];

      const btnA = document.getElementById('step3FilterStatusAll');
      const btnV = document.getElementById('step3FilterStatusViolated');
      const btnP = document.getElementById('step3FilterStatusPass');
      const btnAdd = document.getElementById('step3FilterStatusAdded');
      const cntA = document.getElementById('step3FilterCountAll');
      const cntV = document.getElementById('step3FilterCountViolated');
      const cntP = document.getElementById('step3FilterCountPass');
      const cntAdd = document.getElementById('step3FilterCountAdded');

      const needCount = val.needGuidanceCount !== undefined ? val.needGuidanceCount : val.violatedCount;
      const addedCount = val.results.filter(r => r.student && r.student.isNewlyAdded).length;

      if (cntA) cntA.textContent = `(${val.totalCount})`;
      if (cntV) cntV.textContent = `(${needCount})`;
      if (cntP) cntP.textContent = `(${val.passedCount})`;
      if (cntAdd) cntAdd.textContent = `(${addedCount})`;

      const filterGradeEl = document.getElementById('step3FilterGrade');
      if (filterGradeEl) {
        filterGradeEl.innerHTML = `
          <option value="3학년" selected>3학년 전용 검증 (${val.totalCount}명)</option>
        `;
        filterGradeEl.value = '3학년';
      }

      // 반 필터 드롭다운을 현재 결과 데이터 기반으로 동적 구성
      const classSelect = document.getElementById('step3FilterClass');
      if (classSelect) {
        const availableClasses = new Set();
        val.results.forEach(stRes => {
          if (_step3ResultFilters.grade === 'all' || stRes.grade === _step3ResultFilters.grade) {
            const cleanC = String(stRes.classNum || '').replace(/[^0-9]/g, '');
            if (cleanC) availableClasses.add(cleanC);
          }
        });
        const sortedClasses = Array.from(availableClasses).sort((a, b) => parseInt(a, 10) - parseInt(b, 10));
        let classHtml = '<option value="all">전체 반</option>';
        sortedClasses.forEach(c => {
          classHtml += `<option value="${c}" ${_step3ResultFilters.classNum === c ? 'selected' : ''}>${c}반</option>`;
        });
        classSelect.innerHTML = classHtml;
      }

      const curStatus = _step3ResultFilters.status || 'all';
      [btnA, btnV, btnP, btnAdd].forEach(b => {
        if (b) b.className = 'px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:text-slate-900 transition';
      });

      if (curStatus === 'all' && btnA) {
        btnA.className = 'px-3 py-1.5 rounded-lg text-xs font-black transition bg-indigo-600 text-white shadow-xs';
      } else if (curStatus === 'violated' && btnV) {
        btnV.className = 'px-3 py-1.5 rounded-lg text-xs font-black transition bg-rose-600 text-white shadow-xs';
      } else if (curStatus === 'pass' && btnP) {
        btnP.className = 'px-3 py-1.5 rounded-lg text-xs font-black transition bg-emerald-600 text-white shadow-xs';
      } else if (curStatus === 'added' && btnAdd) {
        btnAdd.className = 'px-3 py-1.5 rounded-lg text-xs font-black transition bg-purple-600 text-white shadow-xs';
      }

      const catSelect = document.getElementById('step3FilterCategory');
      if (catSelect) {
        const curCatVal = _step3ResultFilters.categoryId;
        let optHtml = '<option value="all">모든 교과군</option>';
        if (val.catViolationCounts['__unselected__'] > 0) {
          optHtml += `<option value="__unselected__" ${curCatVal === '__unselected__' ? 'selected' : ''}>⚠️ 선택과목 미신청 (${val.catViolationCounts['__unselected__']}명)</option>`;
        }
        categories.forEach(c => {
          const violCnt = val.catViolationCounts[c.id] || 0;
          optHtml += `<option value="${c.id}" ${curCatVal === c.id ? 'selected' : ''}>${c.name} (${violCnt}명 위반)</option>`;
        });
        catSelect.innerHTML = optHtml;
      }

      const tbody = document.getElementById('step3ResultsTableBody');
      const emptyState = document.getElementById('step3ResultsEmptyState');
      const countBadge = document.getElementById('step3TableResultCount');

      const hasSearch = !!(_step3ResultFilters.search && _step3ResultFilters.search.trim());

      let filtered = val.results.filter(stRes => {
        // 검색어가 입력된 경우 상태 탭(위반/정상/추가)과 무관하게 해당 학생을 직접 검색
        if (!hasSearch) {
          if (_step3ResultFilters.status === 'violated' && stRes.isPass) return false;
          if (_step3ResultFilters.status === 'pass' && !stRes.isPass) return false;
          if (_step3ResultFilters.status === 'added' && (!stRes.student || !stRes.student.isNewlyAdded)) return false;
        }

        if (_step3ResultFilters.grade !== 'all' && stRes.grade !== _step3ResultFilters.grade) return false;
        if (_step3ResultFilters.classNum !== 'all') {
          const stC = String(stRes.classNum || '').replace(/[^0-9]/g, '');
          const fC = String(_step3ResultFilters.classNum || '').replace(/[^0-9]/g, '');
          if (stC !== fC) return false;
        }

        if (_step3ResultFilters.categoryId !== 'all') {
          if (_step3ResultFilters.categoryId === '__unselected__') {
            const hasUnselect = stRes.violations.some(v => v.category && v.category.id === '__unselected__');
            if (!hasUnselect) return false;
          } else {
            const hasCatViol = stRes.violations.some(v => v.category && v.category.id === _step3ResultFilters.categoryId);
            if (!hasCatViol) return false;
          }
        }

        if (hasSearch) {
          const q = _step3ResultFilters.search.trim().toLowerCase();
          const matchName = (stRes.name || '').toLowerCase().includes(q);
          const matchId = String(stRes.studentNum || '').includes(q);
          const matchClass = `${stRes.grade} ${stRes.classNum}반`.toLowerCase().includes(q);
          if (!matchName && !matchId && !matchClass) return false;
        }

        return true;
      });

      if (countBadge) countBadge.textContent = `${filtered.length}명 표시 중`;

      if (!tbody) return;

      if (filtered.length === 0) {
        tbody.innerHTML = '';
        if (emptyState) emptyState.classList.remove('hidden');
        if (typeof renderTransferCategorySummaryTable === 'function') renderTransferCategorySummaryTable([]);
        return;
      }

      if (emptyState) emptyState.classList.add('hidden');

      tbody.innerHTML = filtered.map((item, idx) => {
        const isPass = item.isPass;
        const hasViol = !!item.hasViol;
        const hasDup = !!item.hasDup;

        let rowBg = '';
        if (isPass) {
          rowBg = (idx % 2 === 0 ? 'bg-white' : 'bg-slate-50/50');
        } else if (hasViol && hasDup) {
          rowBg = 'bg-rose-50/60 hover:bg-rose-100/60';
        } else if (hasViol) {
          rowBg = 'bg-rose-50/40 hover:bg-rose-50/70';
        } else {
          rowBg = 'bg-amber-50/40 hover:bg-amber-50/70';
        }

        let violHtml = '';
        if (!hasViol) {
          violHtml = '<span class="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 bg-emerald-100/70 px-2.5 py-1 rounded-lg">✅ 모든 교과군 이수 조건 충족</span>';
        } else {
          violHtml = '<div class="space-y-1.5">';
          item.violations.forEach(v => {
            const cat = v.category;
            const cColor = cat ? (STEP3_COLOR_SCHEMES[cat.color] || STEP3_COLOR_SCHEMES.blue) : STEP3_COLOR_SCHEMES.blue;
            violHtml += `
              <div class="p-1.5 rounded-lg border border-rose-200 bg-white/90 shadow-2xs space-y-0.5">
                <div class="flex items-center gap-1.5 flex-wrap">
                  <span class="text-[10px] font-black px-1.5 py-0.2 rounded ${cColor.badge}">${cat ? cat.name : '교과군'}</span>
                  <span class="text-[10px] font-bold text-slate-500">${v.ruleDesc}</span>
                </div>
                <div class="text-xs font-bold text-rose-800 flex items-center gap-1">
                  <span>🚨${v.reason}</span>
                </div>
              </div>
            `;
          });
          violHtml += '</div>';
        }

        const formatCompactCatName = (catObj) => {
          const rawName = catObj ? String(catObj.name || '') : '교과군';
          if (typeof isCombinedKorEngMathExactName === 'function' && isCombinedKorEngMathExactName(rawName)) {
            return '국어/수학/영어';
          }
          if (typeof isCombinedLifeLiberalExactName === 'function' && isCombinedLifeLiberalExactName(rawName)) {
            return '생활·교양 등';
          }
          return rawName;
        };
        const formatCompactRuleText = (catObj, fallbackDesc) => {
          let desc = fallbackDesc || (catObj ? formatStep3RuleDesc(catObj) : '');
          desc = String(desc || '').replace(/\[2·3학년\s*전체\s*연간\]/g, '연간').replace(/\[2·3학년\s*전체\s*/g, '[');
          return desc.trim();
        };
        const buildIntegratedEvalRows = () => {
          const normFn = (s) => (typeof normalizeSubject === 'function') ? normalizeSubject(s) : String(s || '').replace(/\s+/g, '');
          const s21Norms = new Set((item.priorSem1 || []).map(normFn));
          const s22Norms = new Set((item.priorSem2 || []).map(normFn));
          const s31Norms = new Set((item.sem1 || []).map(normFn));
          const s32Norms = new Set((item.sem2 || []).map(normFn));

          // 해당 교과군 선택 과목(evaluations) 기준: 위반 항목 또는 인정/제외 과목이 있는 항목
          const targetEvals = (item.evaluations || []).filter(e =>
            e.isViolated ||
            (Array.isArray(e.allSubjects) && e.allSubjects.length > 0) ||
            (Array.isArray(e.excludedSubjects) && e.excludedSubjects.length > 0)
          );
          targetEvals.sort((a, b) => {
            const aKem = (typeof isCombinedKorEngMathExactName === 'function' && a.category && isCombinedKorEngMathExactName(a.category.name)) ? 0 : 1;
            const bKem = (typeof isCombinedKorEngMathExactName === 'function' && b.category && isCombinedKorEngMathExactName(b.category.name)) ? 0 : 1;
            return aKem - bKem;
          });

          const coveredNorms = new Set();
          const evalRows = targetEvals.map((v, rIdx) => {
            const cat = v.category;
            const cColor = cat ? (STEP3_COLOR_SCHEMES[cat.color] || STEP3_COLOR_SCHEMES.blue) : STEP3_COLOR_SCHEMES.blue;
            const totalInCat = Array.isArray(v.allSubjects) ? v.allSubjects.length : (v.count || 0);
            const catLabel = formatCompactCatName(cat);
            const ruleShort = formatCompactRuleText(cat, v.ruleDesc);
            const rowBgCls = v.isViolated ? 'bg-rose-50/40' : (rIdx % 2 === 1 ? 'bg-slate-50/70' : 'bg-white');

            const cols = { s21: [], s22: [], s31: [], s32: [] };
            const pushToSemCols = (subjName, isExcludedTag) => {
              const n = normFn(subjName);
              coveredNorms.add(n);
              let placed = false;
              if (s21Norms.has(n)) { cols.s21.push({ name: subjName, isExcluded: isExcludedTag, sem: '2-1' }); placed = true; }
              if (s22Norms.has(n)) { cols.s22.push({ name: subjName, isExcluded: isExcludedTag, sem: '2-2' }); placed = true; }
              if (s31Norms.has(n)) { cols.s31.push({ name: subjName, isExcluded: isExcludedTag, sem: '3-1' }); placed = true; }
              if (s32Norms.has(n)) { cols.s32.push({ name: subjName, isExcluded: isExcludedTag, sem: '3-2' }); placed = true; }
              if (!placed) {
                const isPrior = (v.priorSubjects || []).some(ps => normFn(ps) === n);
                if (isPrior) cols.s21.push({ name: subjName, isExcluded: isExcludedTag, sem: '2-1' });
                else cols.s31.push({ name: subjName, isExcluded: isExcludedTag, sem: '3-1' });
              }
            };

            (v.allSubjects || []).forEach(s => pushToSemCols(s, false));
            (v.excludedSubjects || []).forEach(s => pushToSemCols(s, true));

            const renderSemCell = (arr, optClass) => {
              if (!arr || arr.length === 0) {
                return '<td class="border-r border-b border-slate-200 px-2 py-1.5 text-left text-slate-300 text-[10px]">-</td>';
              }
              const tags = arr.map(entry => {
                if (entry.isExcluded) {
                  return `<span class="text-[10px] font-bold line-through text-slate-400 bg-slate-100 border border-slate-300 px-1.5 py-0.2 rounded shadow-3xs" title="예외처리되어 카운트 제외됨">${entry.name} (제외)</span>`;
                }
                const cls = optClass || `${cColor.badge} border`;
                return `<span class="text-[10px] font-bold px-1.5 py-0.2 rounded ${cls}">${entry.name}</span>`;
              }).join(' ');
              return `<td class="border-r border-b border-slate-200 px-2 py-1.5 align-middle text-left"><div class="flex flex-wrap gap-1 justify-start">${tags}</div></td>`;
            };

            const cellsHtml = `
              <td class="border-r border-b border-slate-200 px-2 py-1.5 font-black text-slate-700 whitespace-nowrap align-middle text-left">
                <span class="inline-block text-[10px] font-black px-1.5 py-0.5 rounded ${cColor.badge} border">${catLabel}</span>
              </td>
              <td class="border-r border-b border-slate-200 px-2 py-1.5 text-[11px] font-bold text-slate-600 whitespace-nowrap align-middle text-left">${ruleShort}</td>
              <td class="border-r border-b border-slate-200 px-2 py-1.5 text-[11px] font-black ${v.isViolated ? 'text-rose-700' : 'text-slate-800'} whitespace-nowrap align-middle text-left">${v.credits ?? (totalInCat * 4)}학점 (${totalInCat}과목)</td>
              ${renderSemCell(cols.s21, 'bg-sky-50 text-sky-800 border border-sky-300')}
              ${renderSemCell(cols.s22, 'bg-emerald-50 text-emerald-800 border border-emerald-300')}
              ${renderSemCell(cols.s31, '')}
              ${renderSemCell(cols.s32, '')}
            `;
            return { rowBgCls, cellsHtml };
          });

          // 교과군 미지정 또는 평가 목록 외 선택 과목 보완 행
          const extraCols = {
            s21: (item.priorSem1 || []).filter(s => !coveredNorms.has(normFn(s))),
            s22: (item.priorSem2 || []).filter(s => !coveredNorms.has(normFn(s))),
            s31: (item.sem1 || []).filter(s => !coveredNorms.has(normFn(s))),
            s32: (item.sem2 || []).filter(s => !coveredNorms.has(normFn(s)))
          };
          const extraAll = [...extraCols.s21, ...extraCols.s22, ...extraCols.s31, ...extraCols.s32];
          if (extraAll.length > 0) {
            const extraCredits = extraAll.reduce((sum, s) => sum + ((typeof getStep3SubjectCredit === 'function') ? getStep3SubjectCredit(s, item.grade) : 4), 0);
            const renderExtraCell = (arr, cls) => {
              if (!arr || arr.length === 0) return '<td class="border-r border-b border-slate-200 px-2 py-1.5 text-left text-slate-300 text-[10px]">-</td>';
              const tags = arr.map(s => `<span class="text-[10px] font-bold px-1.5 py-0.2 rounded ${cls}">${s}</span>`).join(' ');
              return `<td class="border-r border-b border-slate-200 px-2 py-1.5 align-middle text-left"><div class="flex flex-wrap gap-1 justify-start">${tags}</div></td>`;
            };
            evalRows.push({
              rowBgCls: 'bg-slate-50/50',
              cellsHtml: `
                <td class="border-r border-b border-slate-200 px-2 py-1.5 font-black text-slate-500 whitespace-nowrap align-middle text-left">
                  <span class="inline-block text-[10px] font-black px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200">미지정</span>
                </td>
                <td class="border-r border-b border-slate-200 px-2 py-1.5 text-[11px] font-bold text-slate-400 whitespace-nowrap align-middle text-left">조건 없음</td>
                <td class="border-r border-b border-slate-200 px-2 py-1.5 text-[11px] font-black text-slate-600 whitespace-nowrap align-middle text-left">${extraCredits}학점 (${extraAll.length}과목)</td>
                ${renderExtraCell(extraCols.s21, 'bg-sky-50 text-sky-800 border border-sky-300')}
                ${renderExtraCell(extraCols.s22, 'bg-emerald-50 text-emerald-800 border border-emerald-300')}
                ${renderExtraCell(extraCols.s31, 'bg-slate-100 text-slate-700 border border-slate-200')}
                ${renderExtraCell(extraCols.s32, 'bg-slate-100 text-slate-700 border border-slate-200')}
              `
            });
          }

          return evalRows;
        };

        const evalRows = buildIntegratedEvalRows();

        const renderSubjTag = (subj, optClass = '') => {
          const cId = getSubjectCategory(subj, item.grade);
          const cat = cId ? categories.find(c => c.id === cId) : null;
          const cColor = cat ? (STEP3_COLOR_SCHEMES[cat.color] || STEP3_COLOR_SCHEMES.blue) : null;
          const tagClass = optClass || (cColor ? cColor.badge : 'bg-slate-100 text-slate-600 border-slate-200');
          const title = cat ? `${subj} [${cat.name}]` : `${subj} [교과군 미지정]`;
          return `<span class="text-[10px] font-bold px-1.5 py-0.2 rounded ${tagClass} border" title="${title}">${subj}</span>`;
        };

        const orderedCatsForGrouping = categories.filter(c => !(typeof isCombinedKorEngMathExactName === 'function' && isCombinedKorEngMathExactName(c.name)) && !(typeof isCombinedLifeLiberalExactName === 'function' && isCombinedLifeLiberalExactName(c.name)));
        const buildSubjectMatrixTableHtml = () => {
          const semCols = [
            { key: 's21', label: '2-1', list: item.priorSem1 || [], optClass: 'bg-sky-50 text-sky-800 border-sky-300' },
            { key: 's22', label: '2-2', list: item.priorSem2 || [], optClass: 'bg-emerald-50 text-emerald-800 border-emerald-300' },
            { key: 's31', label: '3-1', list: item.sem1 || [], optClass: '' },
            { key: 's32', label: '3-2', list: item.sem2 || [], optClass: '' }
          ];

          const buckets = new Map();
          const ensureBucket = (cat) => {
            const key = cat ? cat.id : '__unassigned__';
            if (!buckets.has(key)) {
              buckets.set(key, { cat, s21: [], s22: [], s31: [], s32: [] });
            }
            return buckets.get(key);
          };

          semCols.forEach(col => {
            col.list.forEach(subj => {
              const cId = getSubjectCategory(subj, item.grade);
              const cat = cId ? orderedCatsForGrouping.find(c => c.id === cId) : null;
              ensureBucket(cat)[col.key].push(subj);
            });
          });

          const orderedKeys = [
            ...orderedCatsForGrouping.map(c => c.id).filter(id => buckets.has(id)),
            ...(buckets.has('__unassigned__') ? ['__unassigned__'] : [])
          ];

          if (orderedKeys.length === 0) {
            return '<div class="text-[10px] text-slate-400 py-2 text-center bg-slate-50 rounded-lg border border-slate-200">선택/이수 과목 없음</div>';
          }

          const rowsHtml = orderedKeys.map((key, rIdx) => {
            const b = buckets.get(key);
            const cat = b.cat;
            const catName = cat ? cat.name : '미지정';
            const cColor = cat ? (STEP3_COLOR_SCHEMES[cat.color] || STEP3_COLOR_SCHEMES.blue) : null;
            const catBadgeClass = cColor ? `${cColor.badge} border` : 'bg-slate-100 text-slate-500 border border-slate-200';
            const rowBgClass = rIdx % 2 === 1 ? 'bg-slate-50/60' : 'bg-white';

            const cellsHtml = semCols.map(col => {
              const list = b[col.key];
              if (!list || list.length === 0) {
                return '<td class="border border-slate-200 px-2 py-1 text-left text-slate-300 text-[10px]">-</td>';
              }
              const tags = list.map(s => renderSubjTag(s, col.optClass)).join(' ');
              return `<td class="border border-slate-200 px-2 py-1 align-middle text-left"><div class="flex flex-wrap gap-1 justify-start">${tags}</div></td>`;
            }).join('');

            return `
              <tr class="${rowBgClass}">
                <td class="border border-slate-200 px-2 py-1 text-left align-middle whitespace-nowrap">
                  <span class="inline-block text-[9.5px] font-black px-1.5 py-0.5 rounded ${catBadgeClass}">${catName}</span>
                </td>
                ${cellsHtml}
              </tr>
            `;
          }).join('');

          return `
            <table class="w-full border-collapse text-[10px] rounded-lg overflow-hidden border border-slate-200 bg-white shadow-2xs">
              <thead>
                <tr class="bg-slate-100 text-slate-700 font-black">
                  <th class="border border-slate-200 px-2 py-1 text-center whitespace-nowrap">교과군</th>
                  <th class="border border-slate-200 px-1.5 py-1 text-center whitespace-nowrap bg-sky-50/70 text-sky-900">2-1</th>
                  <th class="border border-slate-200 px-1.5 py-1 text-center whitespace-nowrap bg-emerald-50/70 text-emerald-900">2-2</th>
                  <th class="border border-slate-200 px-1.5 py-1 text-center whitespace-nowrap bg-blue-50/70 text-blue-900">3-1</th>
                  <th class="border border-slate-200 px-1.5 py-1 text-center whitespace-nowrap bg-indigo-50/70 text-indigo-900">3-2</th>
                </tr>
              </thead>
              <tbody>
                ${rowsHtml}
              </tbody>
            </table>
          `;
        };
        const allCoursesMatrixHtml = buildSubjectMatrixTableHtml();

        let statusBadgeHtml = '';
        if (isPass) {
          statusBadgeHtml = '<span class="px-2.5 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 border border-emerald-300">정상</span>';
        } else if (hasViol && hasDup) {
          statusBadgeHtml = `
            <div class="inline-flex flex-col items-center gap-1">
              <span class="px-2.5 py-0.5 rounded-full text-xs font-black bg-rose-100 text-rose-800 border border-rose-300">위반 ${item.violations.length}</span>
              <span class="px-2.5 py-0.5 rounded-full text-xs font-black bg-amber-100 text-amber-800 border border-amber-300">중복 ${item.dupList.length}</span>
            </div>
          `;
        } else if (hasViol) {
          statusBadgeHtml = `<span class="px-2.5 py-1 rounded-full text-xs font-black bg-rose-100 text-rose-800 border border-rose-300">위반 ${item.violations.length}</span>`;
        } else {
          statusBadgeHtml = `<span class="px-2.5 py-1 rounded-full text-xs font-black bg-amber-100 text-amber-800 border border-amber-300">중복 ${item.dupList.length}</span>`;
        }

        // 점검 필요 내역 (위반 교과군 및 불일치 사유 + 과목 중복 신청 통합)
        let issueDetailsHtml = '';
        if (isPass) {
          issueDetailsHtml = '<span class="inline-block text-[10px] font-bold text-emerald-700 bg-emerald-100/80 border border-emerald-200 px-2 py-0.5 rounded-md leading-snug">✅ 정상<br><span class="text-[9.5px] font-semibold text-emerald-600">(조건 충족 및 중복 없음)</span></span>';
        } else {
          const issueBlocks = [];

          // 1) 교과군 위반 카드 목록
          if (hasViol && item.violations && item.violations.length > 0) {
            const violCards = item.violations.map(v => {
              const cat = v.category;
              const cColor = cat ? (STEP3_COLOR_SCHEMES[cat.color] || STEP3_COLOR_SCHEMES.blue) : STEP3_COLOR_SCHEMES.blue;
              return `
                <div class="p-1.5 rounded-lg border border-rose-200 bg-white/90 shadow-2xs space-y-0.5">
                  <div class="flex items-center gap-1.5 flex-wrap">
                    <span class="text-[10px] font-black px-1.5 py-0.2 rounded ${cColor.badge}">${cat ? cat.name : '교과군'}</span>
                    <span class="text-[10px] font-bold text-slate-500">${v.ruleDesc}</span>
                  </div>
                  <div class="text-xs font-bold text-rose-800 flex items-center gap-1">
                    <span>🚨 ${v.reason}</span>
                  </div>
                </div>
              `;
            }).join('');
            issueBlocks.push(violCards);
          }

          // 2) 중복 신청 배지 블록 (붉은색 강조)
          if (hasDup && Array.isArray(item.dupList) && item.dupList.length > 0) {
            const badges = item.dupList.map(d => {
              const badgeStyle = 'bg-rose-100 text-rose-800 border-rose-300';
              return `<span class="inline-flex items-center px-1.5 py-0.5 rounded text-[11px] font-bold border ${badgeStyle} mr-1 mb-0.5" title="${d.sourceLabel}">${d.subject} (${d.semester}학기 / ${d.sourceLabel})</span>`;
            }).filter((v, i, a) => a.indexOf(v) === i).join('');

            issueBlocks.push(`
              <div class="p-1.5 rounded-lg border border-rose-300 bg-rose-50/80 shadow-2xs space-y-1">
                <div class="text-[10px] font-black text-rose-700 flex items-center gap-1">
                  <span>⚠️ 과목 중복 신청 (${item.dupList.length}건)</span>
                </div>
                <div class="flex flex-wrap items-center">${badges}</div>
              </div>
            `);
          }

          issueDetailsHtml = `<div class="space-y-1.5">${issueBlocks.join('')}</div>`;
        }

        const rowSpan = Math.max(1, evalRows.length);
        const topSepCls = idx > 0 ? 'border-t-2 border-slate-300' : '';
        const firstRowCells = evalRows.length > 0
          ? evalRows[0].cellsHtml
          : '<td colspan="7" class="py-3 px-3 text-center text-[11px] text-slate-400 border-r border-b border-slate-200">선택/이수 과목 없음</td>';

        const firstTr = `
          <tr class="${evalRows[0] ? evalRows[0].rowBgCls : rowBg} ${topSepCls} transition-colors">
            <td rowspan="${rowSpan}" class="py-2.5 px-2 text-center font-black text-slate-700 whitespace-nowrap align-top border-r border-b border-slate-200 ${rowBg}">${item.grade}</td>
            <td rowspan="${rowSpan}" class="py-2.5 px-2 text-center font-bold text-slate-600 whitespace-nowrap align-top border-r border-b border-slate-200 ${rowBg}">${item.classNum}반 ${item.studentNum}번</td>
            <td rowspan="${rowSpan}" class="py-2.5 px-2.5 text-center font-black text-slate-900 align-top border-r border-b border-slate-200 ${rowBg} min-w-[165px] max-w-[230px]">
              <div class="inline-flex items-center justify-center gap-1 flex-wrap">
                <span>${item.name}</span>
                ${item.isDuplicateName ? '<span class="px-1.5 py-0.2 rounded text-[10px] font-black bg-amber-100 text-amber-900 border border-amber-300" title="사전 데이터에 동일 성명이 2명 이상 존재합니다. 반·번호를 확인해주세요.">⚠️동명이인</span>' : ''}
                ${item.student && item.student.isNewlyAdded ? '<span class="px-1.5 py-0.2 rounded text-[10px] font-black bg-indigo-100 text-indigo-700 border border-indigo-200" title="2단계에서 추가된 학생">추가</span>' : ''}
              </div>
              <div class="mt-1.5 text-center">${issueDetailsHtml}</div>
            </td>
            ${firstRowCells}
            <td rowspan="${rowSpan}" class="py-2.5 px-2 text-center whitespace-nowrap align-top border-b border-slate-200 ${rowBg}">
              <button type="button"
                onclick="window.openStudentCategoryExceptionModal('${item.grade}', '${item.classNum}', '${item.studentNum}', decodeURIComponent('${encodeURIComponent(item.name || '')}'))"
                class="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-black bg-indigo-50 hover:bg-indigo-100 text-indigo-700 border border-indigo-200 transition shadow-2xs cursor-pointer"
                title="${item.name} 학생의 교과군별 선택 과목 예외처리 편집">
                <span>✏️ 편집</span>
              </button>
            </td>
          </tr>
        `;

        const restTrs = evalRows.slice(1).map(er => `
          <tr class="${er.rowBgCls} transition-colors">
            ${er.cellsHtml}
          </tr>
        `).join('');

        return firstTr + restTrs;
      }).join('');
    }

    // ==========================================
    // 학생별 기이수 과목 직접 관리 (수동 보정) 모달 제어
    // ==========================================
    let _currentPriorEditingStudent = null;
    let _lastPriorSubjectCredit = 4;
    let _validPriorSubjectCatalog = []; // 목록 내에서만 선택할 수 있는 유효 과목 풀

    try {
      const savedCr = localStorage.getItem('LAST_PRIOR_SUBJECT_CREDIT');
      if (savedCr) {
        const p = parseFloat(savedCr);
        if (!isNaN(p) && p > 0) _lastPriorSubjectCredit = p;
      }
    } catch (e) {}

    function buildValidPriorSubjectCatalog() {
      const allKnownSubjs = new Set();

      // 1) 편제표 '선택' 과목 (지정 제외)
      const curriculumAll = (typeof getAllGradesCurriculum === 'function') ? getAllGradesCurriculum() : [];
      curriculumAll.forEach(c => {
        if (c && c.subject && c.category !== '지정' && c.category !== '학교지정') {
          const cleanS = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(c.subject) : c.subject.trim();
          if (cleanS) allKnownSubjs.add(cleanS);
        }
      });

      // 2) 사전데이터 '선택' 과목 (지정 제외)
      const priorDataG2 = getPriorDataForGrade('2학년');
      const priorDataG3 = getPriorDataForGrade('3학년');
      [priorDataG2, priorDataG3].forEach(pd => {
        if (pd && Array.isArray(pd.courses)) {
          pd.courses.forEach(c => {
            const org = c.organization || '';
            if (org.includes('지정') || org.includes('학교지정')) return;
            const cleanS = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(c.subject) : (c.subject || '').trim();
            if (cleanS) allKnownSubjs.add(cleanS);
          });
        }
      });

      _validPriorSubjectCatalog = Array.from(allKnownSubjs).sort((a, b) => a.localeCompare(b, 'ko'));
      return _validPriorSubjectCatalog;
    }

    function openStudentPriorSubjectModal(grade, classNum, studentNum, name) {
      const cNum = String(classNum || '').replace(/[^0-9]/g, '');
      const sNum = String(studentNum || '').replace(/[^0-9]/g, '');
      const sName = (name || '').trim();
      const stGrade = grade || MultiState.activeGrade || '3학년';
      const targetPriorGrade = (stGrade === '2학년') ? '1학년' : '2학년';
      const targetPriorGradeNum = (stGrade === '2학년') ? '1' : '2';

      const priorDataG3 = getPriorDataForGrade('3학년');
      const priorDataG2 = getPriorDataForGrade('2학년');
      const matchedG3Modal = (priorDataG3 && Array.isArray(priorDataG3.students)) ? findMatchingPriorStudent(priorDataG3.students, cNum, sNum, sName) : null;
      const matchedG2Modal = (priorDataG2 && Array.isArray(priorDataG2.students)) ? findMatchingPriorStudent(priorDataG2.students, cNum, sNum, sName) : null;
      const matchedCurModal = (AppState.priorData && Array.isArray(AppState.priorData.students)) ? findMatchingPriorStudent(AppState.priorData.students, cNum, sNum, sName) : null;

      let allDetails = [];
      const seenModalKeys = new Set();
      const addModalDetails = (cand) => {
        if (!cand) return;
        if (Array.isArray(cand.courseDetails) && cand.courseDetails.length > 0) {
          cand.courseDetails.forEach(cd => {
            if (!cd || !cd.subject) return;
            const cleanS = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(cd.subject) : cd.subject;
            const isPlacementSem2 = (cd.source === '학생편성현황' || Number(cd.uploadSem) === 2);

            if (isPlacementSem2) {
              const semVal = 2;
              const cKey = `${semVal}::${cleanS}`;
              if (!seenModalKeys.has(cKey)) {
                seenModalKeys.add(cKey);
                allDetails.push({
                  ...cd,
                  subject: cleanS,
                  semester: semVal,
                  uploadSem: semVal,
                  grade: targetPriorGrade,
                  source: '학생편성현황'
                });
              }
            } else {
              // 1학기 기이수 과목 (교과학습발달상황): 대상 직전 학년(2학년->1학년, 3학년->2학년) 1학기 과목 포함
              if (cd.grade) {
                const gStr = String(cd.grade).trim();
                const hasOtherGrade = ['1', '2', '3'].some(g => g !== targetPriorGradeNum && gStr.includes(g));
                if (hasOtherGrade && !gStr.includes(targetPriorGradeNum)) return;
              }
              if (cd.semester !== undefined && cd.semester !== null) {
                const semNum = parseInt(String(cd.semester).replace(/[^0-9]/g, ''), 10);
                if (semNum === 2) return;
              }

              const semVal = 1;
              const cKey = `${semVal}::${cleanS}`;
              if (!seenModalKeys.has(cKey)) {
                seenModalKeys.add(cKey);
                allDetails.push({
                  ...cd,
                  subject: cleanS,
                  semester: semVal,
                  uploadSem: semVal,
                  grade: targetPriorGrade,
                  source: '교과학습발달상황'
                });
              }
            }
          });
        } else if (Array.isArray(cand.rawSubjects) && cand.rawSubjects.length > 0) {
          cand.rawSubjects.forEach(rs => {
            let creditVal = _lastPriorSubjectCredit || 4;
            const cm = rs.match(/[\(\[]\s*(\d+(?:\.\d+)?)\s*(?:학점|단위)?[\)\]]/);
            if (cm) creditVal = parseFloat(cm[1]);
            const cleanS = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(rs) : rs.replace(/[\(\[].*?[\)\]]/g, '').trim();
            const cKey = `1::${cleanS}`;
            if (!seenModalKeys.has(cKey)) {
              seenModalKeys.add(cKey);
              allDetails.push({
                subject: cleanS || rs,
                rawSubject: rs,
                normSubject: (typeof normalizeSubject === 'function') ? normalizeSubject(rs) : rs,
                credit: creditVal,
                semester: 1,
                uploadSem: 1,
                grade: targetPriorGrade,
                organization: '',
                classroom: '',
                source: '교과학습발달상황'
              });
            }
          });
        }
      };

      if (stGrade === '3학년') {
        addModalDetails(matchedG3Modal);
        addModalDetails(matchedG2Modal);
        addModalDetails(matchedCurModal);
      } else {
        addModalDetails(matchedG2Modal);
        addModalDetails(matchedCurModal);
      }
      const matchedSt = matchedG3Modal || matchedG2Modal || matchedCurModal;

      // 편제표상 '지정' 과목 Set 구축 ('지정' 과목은 기이수 과목 관리 목록에 표시하지 않음!)
      const curriculumAll = (typeof getAllGradesCurriculum === 'function') ? getAllGradesCurriculum() : [];
      const designatedSubjNormSet = new Set();
      curriculumAll.forEach(c => {
        if (c.category === '지정' || c.category === '학교지정') {
          const norm = (typeof normalizeSubject === 'function') ? normalizeSubject(c.subject) : c.subject;
          if (norm) designatedSubjNormSet.add(norm);
        }
      });
      const isDesignated = (s, org, source) => {
        if (!s) return false;
        // 학생편성현황은 편제명(organization)에 '필수이수' 등이 기재될 수 있으므로, 순수 편제표상 학교지정 과목명으로만 판별
        if (source !== '학생편성현황' && org && (org.includes('학교지정') || org === '지정')) return true;
        const norm = (typeof normalizeSubject === 'function') ? normalizeSubject(s) : s;
        return designatedSubjNormSet.has(norm);
      };

      // 기이수 과목 중 '지정' 과목은 화면에 표시하지 않고 보존, '선택' 과목만 편집 목록에 노출
      const visibleElectiveDetails = allDetails.filter(cd => !isDesignated(cd.subject || cd.rawSubject, cd.organization, cd.source));
      const preservedDesignatedDetails = allDetails.filter(cd => isDesignated(cd.subject || cd.rawSubject, cd.organization, cd.source));

      _currentPriorEditingStudent = {
        grade: stGrade,
        classNum: cNum,
        studentNum: sNum,
        name: sName,
        matchedKey: matchedSt ? (matchedSt.key || null) : null,
        courseDetails: visibleElectiveDetails,
        preservedDesignatedDetails: preservedDesignatedDetails
      };

      const badgeEl = document.getElementById('modalPriorStudentBadge');
      if (badgeEl) {
        badgeEl.textContent = `${stGrade} ${cNum}반 ${sNum}번 ${sName}`;
      }

      // 유효 과목 카탈로그 빌드
      buildValidPriorSubjectCatalog();

      // 검색창 및 선택 상태 초기화
      clearPriorSubjectSearch();

      const gradeSel = document.getElementById('modalAddPriorGrade');
      if (gradeSel) {
        gradeSel.value = stGrade === '3학년' ? '2학년' : '1학년';
      }

      const semSel = document.getElementById('modalAddPriorSemester');
      if (semSel) semSel.value = '1';

      const creditInp = document.getElementById('modalAddPriorCredit');
      if (creditInp) creditInp.value = String(_lastPriorSubjectCredit || 4);

      renderModalPriorSubjectsTable();
      filterPriorSubjectSearch(''); // 모달 열릴 때 초기 과목 목록 로드

      const modal = document.getElementById('studentPriorSubjectModal');
      if (modal) modal.classList.remove('hidden');
    }
    window.openStudentPriorSubjectModal = openStudentPriorSubjectModal;

    function closeStudentPriorSubjectModal() {
      const modal = document.getElementById('studentPriorSubjectModal');
      if (modal) modal.classList.add('hidden');
      const ddList = document.getElementById('modalPriorSubjectDropdownList');
      if (ddList) ddList.classList.add('hidden');
      _currentPriorEditingStudent = null;
    }
    window.closeStudentPriorSubjectModal = closeStudentPriorSubjectModal;

    // 전체 시수종합 편제표(getAllGradesCurriculum) 기준 과목 학기 조회 헬퍼
    function getCurriculumSemesterForSubject(subjectName, preferredGrade = '') {
      if (!subjectName) return '-';
      const curriculumAll = (typeof getAllGradesCurriculum === 'function') ? getAllGradesCurriculum() : [];
      if (!curriculumAll || curriculumAll.length === 0) return '-';

      const normSubj = (typeof normalizeSubject === 'function') ? normalizeSubject(subjectName) : subjectName.trim().toLowerCase();
      const baseSubj = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(subjectName) : subjectName.trim();

      // 1순위: 지정된 학년(예: 2학년)에서 매칭되는 과목 탐색
      const matchInGrade = curriculumAll.filter(c => {
        if (preferredGrade && c.grade !== preferredGrade) return false;
        const cNorm = (typeof normalizeSubject === 'function') ? normalizeSubject(c.subject) : (c.subject || '').trim().toLowerCase();
        const cBase = c.baseSubject || ((typeof getBaseSubjectName === 'function') ? getBaseSubjectName(c.subject) : c.subject);
        return cNorm === normSubj || cBase === baseSubj || c.subject === subjectName;
      });

      // 2순위: 전학년 편제표에서 매칭되는 과목 탐색
      const targetList = matchInGrade.length > 0 ? matchInGrade : curriculumAll.filter(c => {
        const cNorm = (typeof normalizeSubject === 'function') ? normalizeSubject(c.subject) : (c.subject || '').trim().toLowerCase();
        const cBase = c.baseSubject || ((typeof getBaseSubjectName === 'function') ? getBaseSubjectName(c.subject) : c.subject);
        return cNorm === normSubj || cBase === baseSubj || c.subject === subjectName;
      });

      if (targetList.length > 0) {
        const sems = new Set(targetList.map(c => parseInt(c.semester, 10)).filter(s => s === 1 || s === 2));
        if (sems.has(1) && sems.has(2)) {
          return '1·2학기';
        } else if (sems.has(1)) {
          return '1학기';
        } else if (sems.has(2)) {
          return '2학기';
        }
      }

      return '-';
    }
    window.getCurriculumSemesterForSubject = getCurriculumSemesterForSubject;

    // 실시간 과목 검색 및 키보드 자동완성 상태 변수
    let _highlightedDropdownIndex = 0;
    let _currentFilteredPriorSubjects = [];

    // 하이라이트 UI 갱신 헬퍼
    function updatePriorDropdownHighlight() {
      const items = document.querySelectorAll('.prior-subj-dropdown-item');
      items.forEach((el, idx) => {
        const badge = el.querySelector('.prior-subj-item-badge');
        if (idx === _highlightedDropdownIndex) {
          el.className = 'prior-subj-dropdown-item px-3 py-2.5 bg-indigo-600 text-white cursor-pointer flex items-center justify-between text-xs transition-colors font-bold shadow-xs';
          if (badge) {
            badge.className = 'prior-subj-item-badge text-[10px] text-indigo-700 font-extrabold bg-white px-2 py-0.5 rounded shadow-2xs';
            badge.textContent = '선택 (Enter)';
          }
          if (typeof el.scrollIntoView === 'function') {
            el.scrollIntoView({ block: 'nearest' });
          }
        } else {
          el.className = 'prior-subj-dropdown-item px-3 py-2.5 hover:bg-indigo-50/90 text-slate-800 cursor-pointer flex items-center justify-between text-xs transition-colors';
          if (badge) {
            badge.className = 'prior-subj-item-badge text-[10px] text-indigo-600 font-extrabold bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded';
            badge.textContent = '선택';
          }
        }
      });
    }

    // 실시간 과목 검색 및 목록 제어 (대형 인라인 전용 패널)
    function filterPriorSubjectSearch(keyword = '') {
      const ddList = document.getElementById('modalPriorSubjectDropdownList');
      const countEl = document.getElementById('modalPriorSearchMatchCount');
      if (!ddList) return;
      ddList.classList.remove('hidden');

      const q = String(keyword || '').trim().toLowerCase();
      const catalog = _validPriorSubjectCatalog && _validPriorSubjectCatalog.length > 0 
        ? _validPriorSubjectCatalog 
        : buildValidPriorSubjectCatalog();

      let matched = [];
      if (!q) {
        matched = catalog.slice(0, 50); // 기본 50개 과목 넉넉하게 표시
      } else {
        matched = catalog.filter(s => s.toLowerCase().includes(q));
      }

      _currentFilteredPriorSubjects = matched;
      _highlightedDropdownIndex = 0; // 항상 첫 번째 항목이 기본 선택되도록 0 초기화

      if (countEl) {
        countEl.textContent = q ? `${matched.length}개 검색됨` : `총 ${catalog.length}개 중 ${matched.length}개 표시`;
      }

      if (matched.length === 0) {
        ddList.innerHTML = '<div class="p-6 text-center text-slate-400 text-xs font-medium">검색 결과가 없습니다.<br><span class="text-[11px] text-slate-400">(편제표 및 사전데이터 내 과목만 선택 가능)</span></div>';
        return;
      }

      ddList.innerHTML = matched.map((s, idx) => {
        let displayHtml = s;
        if (q) {
          const qIdx = s.toLowerCase().indexOf(q);
          if (qIdx !== -1) {
            displayHtml = s.substring(0, qIdx) + '<mark class="bg-indigo-200 text-indigo-900 font-black rounded px-0.5">' + s.substring(qIdx, qIdx + q.length) + '</mark>' + s.substring(qIdx + q.length);
          }
        }
        const isSelected = (idx === 0);
        const itemClass = isSelected
          ? 'prior-subj-dropdown-item px-3 py-2.5 bg-indigo-600 text-white cursor-pointer flex items-center justify-between text-xs transition-colors font-bold shadow-xs'
          : 'prior-subj-dropdown-item px-3 py-2.5 hover:bg-indigo-50/90 text-slate-800 cursor-pointer flex items-center justify-between text-xs transition-colors';
        const badgeClass = isSelected
          ? 'prior-subj-item-badge text-[10px] text-indigo-700 font-extrabold bg-white px-2 py-0.5 rounded shadow-2xs'
          : 'prior-subj-item-badge text-[10px] text-indigo-600 font-extrabold bg-indigo-50 border border-indigo-200 px-1.5 py-0.5 rounded';
        const badgeText = isSelected ? '선택 (Enter)' : '선택';

        return `
          <div data-index="${idx}" onclick="window.selectPriorSubjectFromList('${s.replace(/'/g, "\\'")}', true)" 
            class="${itemClass}">
            <span class="font-bold text-xs">${displayHtml}</span>
            <span class="${badgeClass}">${badgeText}</span>
          </div>
        `;
      }).join('');

      // 첫 번째 항목을 기본 선택 값으로 hidden input에 동기화
      const hiddenInput = document.getElementById('modalSelectedPriorSubject');
      if (matched.length > 0 && hiddenInput) {
        hiddenInput.value = matched[0];
      }
    }
    window.filterPriorSubjectSearch = filterPriorSubjectSearch;

    // 키보드 방향키(ArrowDown, ArrowUp) 및 엔터(Enter) 내비게이션 핸들러
    function handlePriorSubjectSearchKeydown(e) {
      const list = _currentFilteredPriorSubjects || [];

      if (e.key === 'ArrowDown') {
        if (list.length === 0) return;
        e.preventDefault();
        _highlightedDropdownIndex = (_highlightedDropdownIndex + 1) % list.length;
        updatePriorDropdownHighlight();
        const hiddenInput = document.getElementById('modalSelectedPriorSubject');
        if (hiddenInput && list[_highlightedDropdownIndex]) {
          hiddenInput.value = list[_highlightedDropdownIndex];
        }
      } else if (e.key === 'ArrowUp') {
        if (list.length === 0) return;
        e.preventDefault();
        _highlightedDropdownIndex = (_highlightedDropdownIndex - 1 + list.length) % list.length;
        updatePriorDropdownHighlight();
        const hiddenInput = document.getElementById('modalSelectedPriorSubject');
        if (hiddenInput && list[_highlightedDropdownIndex]) {
          hiddenInput.value = list[_highlightedDropdownIndex];
        }
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (list.length > 0) {
          const selectedSubj = list[_highlightedDropdownIndex] || list[0];
          selectPriorSubjectFromList(selectedSubj, false);
          // 엔터 입력 시 바로 과목 추가 실행!
          handleAddPriorSubjectToModal();
        } else {
          handleAddPriorSubjectToModal();
        }
      } else if (e.key === 'Escape') {
        clearPriorSubjectSearch();
      }
    }
    window.handlePriorSubjectSearchKeydown = handlePriorSubjectSearchKeydown;

    function selectPriorSubjectFromList(subj, autoAdd = false) {
      const searchInput = document.getElementById('modalPriorSubjectSearchInput');
      const hiddenInput = document.getElementById('modalSelectedPriorSubject');

      if (searchInput) searchInput.value = subj;
      if (hiddenInput) hiddenInput.value = subj;

      showSelectedNotice(subj);

      if (autoAdd) {
        handleAddPriorSubjectToModal();
      }
    }
    window.selectPriorSubjectFromList = selectPriorSubjectFromList;

    function showSelectedNotice(subj) {
      const noticeBox = document.getElementById('modalPriorSubjectSelectedNotice');
      const noticeName = document.getElementById('modalPriorSubjectSelectedName');
      if (noticeBox && noticeName) {
        noticeName.textContent = subj;
        noticeBox.classList.remove('hidden');
      }
    }

    function clearPriorSubjectSearch() {
      const searchInput = document.getElementById('modalPriorSubjectSearchInput');
      const hiddenInput = document.getElementById('modalSelectedPriorSubject');
      const noticeBox = document.getElementById('modalPriorSubjectSelectedNotice');

      if (searchInput) searchInput.value = '';
      if (hiddenInput) hiddenInput.value = '';
      if (noticeBox) noticeBox.classList.add('hidden');
      _highlightedDropdownIndex = 0;
      filterPriorSubjectSearch(''); // 검색어 초기화 시 기본 목록 다시 표시
    }
    window.clearPriorSubjectSearch = clearPriorSubjectSearch;

    function renderModalPriorSubjectsTable() {
      if (!_currentPriorEditingStudent) return;
      const list = _currentPriorEditingStudent.courseDetails || [];
      const tbody = document.getElementById('modalPriorSubjectsTbody');
      const emptyEl = document.getElementById('modalPriorSubjectsEmpty');
      const countEl = document.getElementById('modalPriorSubjectsCount');

      if (countEl) countEl.textContent = `총 ${list.length}과목`;

      if (!tbody) return;

      if (list.length === 0) {
        tbody.innerHTML = '';
        if (emptyEl) emptyEl.classList.remove('hidden');
        return;
      }

      if (emptyEl) emptyEl.classList.add('hidden');

      tbody.innerHTML = list.map((cd, idx) => {
        let displaySem = '-';
        let semBadgeClass = 'text-indigo-700 bg-indigo-50/70 border-indigo-200';
        const isSem2 = (cd.source === '학생편성현황' || Number(cd.uploadSem) === 2 || Number(cd.semester) === 2);
        const isSem1 = (cd.source === '교과학습발달상황' || Number(cd.uploadSem) === 1 || Number(cd.semester) === 1);

        if (isSem2) {
          displaySem = '2학기 (수강중)';
          semBadgeClass = 'text-emerald-800 bg-emerald-100/90 border-emerald-300';
        } else if (isSem1) {
          displaySem = '1학기 (기이수)';
          semBadgeClass = 'text-sky-800 bg-sky-100/90 border-sky-300';
        } else {
          const currSem = getCurriculumSemesterForSubject(cd.subject || cd.rawSubject, cd.grade);
          displaySem = (currSem && currSem !== '-') ? currSem : (cd.semester ? cd.semester + '학기' : '-');
        }

        return `
          <tr class="hover:bg-indigo-50/40 transition-colors">
            <td class="py-2.5 px-3 text-center font-bold text-slate-700 whitespace-nowrap">${cd.grade || '-'}</td>
            <td class="py-2.5 px-3 text-center font-black whitespace-nowrap">
              <span class="px-2 py-0.5 rounded text-[11px] font-black border ${semBadgeClass}">${displaySem}</span>
            </td>
            <td class="py-2.5 px-3 font-black text-slate-900">
              <div class="flex items-center gap-1.5">
                <span>${cd.subject || cd.rawSubject}</span>
                ${cd.organization ? `<span class="text-[10px] text-slate-400 font-normal">(${cd.organization})</span>` : ''}
              </div>
            </td>
            <td class="py-2.5 px-3 text-center font-black text-slate-700 whitespace-nowrap">${cd.credit ? cd.credit + '학점' : '-'}</td>
            <td class="py-2.5 px-3 text-center whitespace-nowrap">
              <button type="button" onclick="window.handleRemovePriorSubjectFromModal(${idx})" class="p-1 rounded text-rose-500 hover:text-rose-700 hover:bg-rose-50 transition cursor-pointer" title="과목 삭제">
                <svg class="w-4 h-4 inline-block" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" /></svg>
              </button>
            </td>
          </tr>
        `;
      }).join('');
    }
    window.renderModalPriorSubjectsTable = renderModalPriorSubjectsTable;

    function handleAddPriorSubjectToModal(silent = false) {
      if (!_currentPriorEditingStudent) return false;

      const searchInput = document.getElementById('modalPriorSubjectSearchInput');
      const hiddenInput = document.getElementById('modalSelectedPriorSubject');
      const gradeSel = document.getElementById('modalAddPriorGrade');
      const semSel = document.getElementById('modalAddPriorSemester');
      const creditInput = document.getElementById('modalAddPriorCredit');

      const inputVal = searchInput ? searchInput.value.trim() : '';
      const selectedVal = hiddenInput ? hiddenInput.value.trim() : '';

      // [목록 내에서만 선택 제한 검증]: 반드시 유효 카탈로그에 존재하는 과목이어야 함!
      const catalog = _validPriorSubjectCatalog && _validPriorSubjectCatalog.length > 0 
        ? _validPriorSubjectCatalog 
        : buildValidPriorSubjectCatalog();

      let targetSubj = '';
      if (selectedVal && catalog.includes(selectedVal)) {
        targetSubj = selectedVal;
      } else if (inputVal) {
        const match = catalog.find(s => s.toLowerCase() === inputVal.toLowerCase());
        if (match) {
          targetSubj = match;
        }
      }

      if (!targetSubj) {
        if (!silent) {
          alert('⚠️ 과목은 목록 내에 존재하는 과목 중에서만 선택해야 합니다.\n\n검색창에 입력 후 나타나는 목록에서 원하는 과목을 선택하거나 Enter 키를 눌러주세요.');
        }
        return false;
      }

      const gradeVal = gradeSel ? gradeSel.value : '2학년';
      let semVal = semSel ? parseInt(semSel.value, 10) : 1;
      const creditVal = creditInput ? parseFloat(creditInput.value) || 4 : 4;

      // 편제표 기준 학기 자동 연동 (편제표에 1학기/2학기 단독 개설 과목인 경우 해당 학기로 자동 정합)
      const currSemInfo = getCurriculumSemesterForSubject(targetSubj, gradeVal);
      if (currSemInfo === '1학기') {
        semVal = 1;
      } else if (currSemInfo === '2학기') {
        semVal = 2;
      }

      _lastPriorSubjectCredit = creditVal;
      try {
        localStorage.setItem('LAST_PRIOR_SUBJECT_CREDIT', String(creditVal));
      } catch (e) {}

      const cleanSubj = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(targetSubj) : targetSubj;
      const normSubj = (typeof normalizeSubject === 'function') ? normalizeSubject(targetSubj) : targetSubj;

      const isDuplicate = (_currentPriorEditingStudent.courseDetails || []).some(cd => {
        return (cd.grade === gradeVal) && (cd.semester === semVal) &&
               ((cd.normSubject && cd.normSubject === normSubj) || (cd.subject === cleanSubj));
      });

      if (isDuplicate) {
        if (!silent) alert(`이미 등록된 과목입니다: [${gradeVal} ${semVal}학기 ${cleanSubj}]`);
        return false;
      }

      _currentPriorEditingStudent.courseDetails.push({
        subject: cleanSubj,
        rawSubject: `${cleanSubj}(${creditVal})`,
        normSubject: normSubj,
        credit: creditVal,
        semester: semVal,
        grade: gradeVal,
        organization: '수동등록',
        classroom: ''
      });

      clearPriorSubjectSearch();
      renderModalPriorSubjectsTable();

      // 추가 후 검색창에 다시 포커스 유지하여 연속 입력 편리성 극대화
      if (searchInput) {
        searchInput.focus();
      }

      return true;
    }
    window.handleAddPriorSubjectToModal = handleAddPriorSubjectToModal;

    function handleRemovePriorSubjectFromModal(idx) {
      if (!_currentPriorEditingStudent || !_currentPriorEditingStudent.courseDetails) return;
      _currentPriorEditingStudent.courseDetails.splice(idx, 1);
      renderModalPriorSubjectsTable();
    }
    window.handleRemovePriorSubjectFromModal = handleRemovePriorSubjectFromModal;

    function handleSaveStudentPriorSubjects() {
      try {
        if (!_currentPriorEditingStudent) {
          closeStudentPriorSubjectModal();
          return;
        }

        // 만약 검색창에 과목이 입력/선택되어 있다면 먼저 자동으로 추가 시도!
        const searchInput = document.getElementById('modalPriorSubjectSearchInput');
        const hiddenInput = document.getElementById('modalSelectedPriorSubject');
        if ((searchInput && searchInput.value.trim()) || (hiddenInput && hiddenInput.value.trim())) {
          handleAddPriorSubjectToModal(true);
        }

        const { grade, classNum, studentNum, name, matchedKey, courseDetails, preservedDesignatedDetails } = _currentPriorEditingStudent;
        const activeG = MultiState.activeGrade || grade || '3학년';
        const studentGrade = (grade === '2학년' || grade === '3학년') ? grade : (activeG === '2학년' ? '2학년' : '3학년');
        const activeYear = MultiState.activeYear || '2027.10.11.';
        const currAY = MultiState.activeAcademicYear || '2027학년도';

        // 최종 전체 과목 목록 = 보존된 지정과목 + 사용자가 편집한 선택과목
        const finalAllDetails = [
          ...(Array.isArray(preservedDesignatedDetails) ? preservedDesignatedDetails : []),
          ...(Array.isArray(courseDetails) ? courseDetails : [])
        ];

        const curAcadData = getAcadData();
        const dateList = Array.from(new Set([
          ...((MultiState.datesByAcademicYear && MultiState.datesByAcademicYear[currAY]) || []),
          ...(MultiState.yearsList || []),
          activeYear
        ].filter(Boolean)));

        // 해당 학생의 소속 학년(studentGrade)에는 반드시 반영하고, 반대 학년은 이미 해당 학생이 사전데이터에 존재하는 경우에만 동기화 (타 학년 오염 원천 차단)
        const targetGrades = Array.from(new Set([studentGrade, '3학년', '2학년']));

        targetGrades.forEach(tGrade => {
          dateList.forEach(d => {
            if (!curAcadData[d]) curAcadData[d] = {};
            if (!curAcadData[d][tGrade]) curAcadData[d][tGrade] = createEmptyGradeState(tGrade);

            // 타 학년(tGrade !== studentGrade)인데 사전데이터가 비어있다면 빈 사전데이터를 새로 만들지 않고 건너뜀
            if (tGrade !== studentGrade && (!curAcadData[d][tGrade].priorData || !Array.isArray(curAcadData[d][tGrade].priorData.students) || curAcadData[d][tGrade].priorData.students.length === 0)) {
              return;
            }

            if (!curAcadData[d][tGrade].priorData) {
              curAcadData[d][tGrade].priorData = {
                fileName: '사전 데이터 (보정 반영)',
                students: [],
                totalRecords: 0,
                courses: [],
                subjects: []
              };
            }
            const pObj = curAcadData[d][tGrade].priorData;
            if (!Array.isArray(pObj.students)) pObj.students = [];

            // pObj.students 원본 배열 안의 진짜 객체를 직접 찾아 갱신 (findMatchingPriorStudent와 동일한 우선순위 보장)
            const cleanName = (name || '').trim();
            let originalSt = null;
            if (matchedKey) {
              originalSt = pObj.students.find(p => p && p.key === matchedKey);
            }
            if (!originalSt) {
              originalSt = pObj.students.find(p => {
                if (!p) return false;
                const pc = String(p.classNum || '').replace(/[^0-9]/g, '') === classNum;
                const pn = String(p.studentNum || '').replace(/[^0-9]/g, '') === studentNum;
                return pc && pn && (p.name || '').trim() === cleanName;
              });
            }
            if (!originalSt) {
              originalSt = pObj.students.find(p => {
                if (!p) return false;
                const pc = String(p.classNum || '').replace(/[^0-9]/g, '') === classNum;
                return pc && (p.name || '').trim() === cleanName;
              });
            }
            if (!originalSt) {
              const nameMatches = pObj.students.filter(p => p && (p.name || '').trim() === cleanName);
              if (nameMatches.length === 1) {
                originalSt = nameMatches[0];
              } else if (nameMatches.length > 1) {
                originalSt = nameMatches.find(p => String(p.studentNum || '').replace(/[^0-9]/g, '') === studentNum) || nameMatches[0];
              }
            }

            // 타 학년(tGrade !== studentGrade)에 해당 학생이 원래 없었다면 타 학년에 학생을 새로 추가하지 않음
            if (!originalSt) {
              if (tGrade !== studentGrade) return;
              originalSt = {
                key: `${classNum}_${studentNum}_${name}`,
                grade: studentGrade,
                classNum,
                studentNum,
                name,
                subjects: [],
                rawSubjects: [],
                courseDetails: []
              };
              pObj.students.push(originalSt);
            }

            // pObj.students 원본 배열 안의 originalSt 객체를 직접 수정!
            originalSt.courseDetails = JSON.parse(JSON.stringify(finalAllDetails));
            originalSt.rawSubjects = finalAllDetails.map(cd => cd.rawSubject || `${cd.subject}(${cd.credit || 4})`);
            originalSt.subjects = Array.from(new Set(finalAllDetails.map(cd => cd.normSubject || (typeof normalizeSubject === 'function' ? normalizeSubject(cd.subject) : cd.subject)).filter(Boolean)));

            // 카탈로그 및 학기별 통계 갱신
            let totalRecords = 0;
            const courseCatMap = new Map();
            pObj.students.forEach(s => {
              if (!s) return;
              (s.courseDetails || []).forEach(cd => {
                if (!cd || !cd.subject) return;
                totalRecords++;
                const catKey = `${cd.grade || '2학년'}::${cd.semester || 1}학기::${cd.subject}`;
                if (!courseCatMap.has(catKey)) {
                  courseCatMap.set(catKey, {
                    key: catKey,
                    subject: cd.subject,
                    rawSubject: cd.rawSubject || `${cd.subject}(${cd.credit || 4})`,
                    grade: cd.grade || '2학년',
                    semester: cd.semester || 1,
                    credit: cd.credit || 4,
                    organization: cd.organization || '수동등록',
                    source: '수동보정'
                  });
                }
              });
            });
            pObj.totalRecords = totalRecords;
            pObj.courses = Array.from(courseCatMap.values());
            pObj.subjects = Array.from(new Set(pObj.courses.map(c => c.subject)));
            if (typeof computePriorSemesterStats === 'function') {
              const semStats = computePriorSemesterStats(pObj);
              pObj.sem1StudentCount = semStats.sem1StCount;
              pObj.sem1RecordCount = semStats.sem1RecCount;
              pObj.sem2StudentCount = semStats.sem2StCount;
              pObj.sem2RecordCount = semStats.sem2RecCount;
            }
            // 이전 교차검증 캐시 무효화 (최신 기이수 과목 기준으로 재계산되도록 보장)
            curAcadData[d][tGrade].crossCheckResult = null;
          });
        });

        // AppState.priorData 즉시 동기화
        if (curAcadData[activeYear]?.[activeG]?.priorData) {
          AppState.priorData = curAcadData[activeYear][activeG].priorData;
        }

        updatePriorDataUI();
        saveAllState();

        // 3단계 선택조건 검증 즉시 재실행 및 화면 결과 테이블 강제 재렌더링
        if (typeof runStep3Validation === 'function') {
          // window._step3LastValidationResult = null;
        }
        if (typeof renderStep3ValidationResults === 'function') {
          renderStep3ValidationResults();
        }

        closeStudentPriorSubjectModal();
        alert(`✅ [${name}] 학생의 기이수 과목이 성공적으로 저장되었습니다!\n선택조건 검증 결과가 즉시 갱신되었습니다.`);
      } catch (err) {
        console.error('handleSaveStudentPriorSubjects error:', err);
        alert('저장 처리 중 오류가 발생했습니다: ' + (err.message || err));
        closeStudentPriorSubjectModal();
      }
    }
    window.handleSaveStudentPriorSubjects = handleSaveStudentPriorSubjects;

    function renderStep3CategoryList() {
      const sData = getStep3Data();
      const categories = sData.categories || [];
      const grid = document.getElementById('step3CategoryCardGrid');
      const emptyState = document.getElementById('step3CategoriesEmptyState');

      if (!grid) return;

      if (categories.length === 0) {
        grid.innerHTML = '';
        if (emptyState) emptyState.classList.remove('hidden');
        return;
      }

      if (emptyState) emptyState.classList.add('hidden');

      const mappings = sData.mappings || {};
      const catCountMap = {};
      categories.forEach(c => { catCountMap[c.id] = 0; });
      for (const k in mappings) {
        const cId = mappings[k];
        if (catCountMap[cId] !== undefined) catCountMap[cId]++;
      }

      grid.innerHTML = categories.map(cat => {
        const color = STEP3_COLOR_SCHEMES[cat.color] || STEP3_COLOR_SCHEMES.blue;
        const ruleText = formatStep3RuleDesc(cat);
        const mappedCount = catCountMap[cat.id] || 0;

        return `
          <div class="bg-white border ${color.border} rounded-2xl p-4 shadow-sm hover:shadow-md transition space-y-3 relative overflow-hidden">
            <div class="h-1.5 w-full ${color.dot} absolute top-0 left-0"></div>

            <div class="flex items-start justify-between gap-2 pt-1">
              <div class="flex items-center gap-2">
                <span class="w-3 h-3 rounded-full ${color.dot} shrink-0"></span>
                <h4 class="text-sm font-black text-slate-800">${cat.name}</h4>
              </div>
              <span class="text-xs px-2 py-0.5 rounded-full font-bold ${color.badge}">
                ${mappedCount}과목 매핑됨
              </span>
            </div>

            <div class="p-2.5 rounded-xl bg-slate-50 border border-slate-200/80 space-y-1">
              <div class="text-[11px] font-bold text-slate-500">선택 제한 조건:</div>
              <div class="text-xs font-black text-indigo-950 flex items-center gap-1.5">
                <span>📌 ${ruleText}</span>
              </div>
            </div>

            <div class="grid grid-cols-2 gap-2 text-[11px] font-bold text-slate-600">
              <div class="bg-slate-50 p-1.5 rounded-lg border border-slate-200 text-center">
                <span class="text-slate-400 block text-[10px]">적용 대상</span>
                <span>${cat.targetGrade === '전체' ? '2·3학년 전체' : cat.targetGrade}</span>
              </div>
              <div class="bg-slate-50 p-1.5 rounded-lg border border-slate-200 text-center">
                <span class="text-slate-400 block text-[10px]">학기 범위</span>
                <span>${cat.targetSemester === '1' ? '1학기만' : (cat.targetSemester === '2' ? '2학기만' : '연간 1·2학기')}</span>
              </div>
            </div>

            <div class="flex items-center justify-end gap-1.5 pt-2 border-t border-slate-100">
              <button type="button" onclick="window.openStep3CategoryModal('${cat.id}')" class="px-2.5 py-1 text-xs font-bold text-indigo-600 hover:bg-indigo-50 rounded-lg transition">
                ✏️ 수정
              </button>
              <button type="button" onclick="window.deleteStep3Category('${cat.id}')" class="px-2.5 py-1 text-xs font-bold text-rose-600 hover:bg-rose-50 rounded-lg transition">
                🗑️ 삭제
              </button>
            </div>
          </div>
        `;
      }).join('');
    }

    function renderStep3SubjectMappingTable() {
      const sData = getStep3Data();
      const categories = sData.categories || [];
      const subjects = getAllCurriculumSubjectsForStep3();

      // 요구사항: '입학생 교육과정' 업로드 파일에 없는 과목은 배정 대기 과목 목록에 배치하기
      if (!sData.manualMappings) sData.manualMappings = {};
      let autoCleaned = false;
      subjects.forEach(cs => {
        const neisInfo = (typeof getSubjectNeisInfo === 'function') ? getSubjectNeisInfo(cs.subject, cs.grade) : null;
        if (!neisInfo) {
          const key = `${cs.grade}::${cs.subject}`;
          // 사용자가 수동으로 이동한 것이 아니라면 배정 대기(미배정) 상태로 유지
          if (!sData.manualMappings[key] && !sData.manualMappings[cs.subject]) {
            if (sData.mappings[key] || sData.mappings[cs.subject]) {
              delete sData.mappings[key];
              delete sData.mappings[cs.subject];
              autoCleaned = true;
            }
          }
        }
      });
      if (autoCleaned) {
        saveStep3Data(sData);
      }

      const curGrade = _step3MappingFilters.grade;
      ['All', '1', '2', '3'].forEach(k => {
        const btn = document.getElementById('step3MapGradeFilter' + k);
        if (!btn) return;
        const targetVal = k === 'All' ? 'all' : (k + '학년');
        if (curGrade === targetVal) {
          btn.className = 'px-2.5 py-1 rounded font-black bg-indigo-600 text-white';
        } else {
          btn.className = 'px-2.5 py-1 rounded font-bold text-slate-600 hover:text-slate-900';
        }
      });

      const catSelect = document.getElementById('step3MapFilterCategory');
      if (catSelect) {
        const curCat = _step3MappingFilters.categoryId;
        let optHtml = '<option value="all">모든 교과군 보기</option><option value="__unmapped__">⚠️ 미지정 과목만 보기</option>';
        categories.forEach(c => {
          optHtml += `<option value="${c.id}" ${curCat === c.id ? 'selected' : ''}>${c.name}</option>`;
        });
        catSelect.innerHTML = optHtml;
      }

      const batchCatSelect = document.getElementById('step3BatchCategorySelect');
      if (batchCatSelect) {
        let bHtml = '<option value="">교과군 선택...</option><option value="__clear__">[미지정으로 해제]</option>';
        categories.forEach(c => {
          bHtml += `<option value="${c.id}">${c.name}</option>`;
        });
        batchCatSelect.innerHTML = bHtml;
      }

      let filtered = subjects.filter(cs => {
        if (_step3MappingFilters.grade !== 'all' && cs.grade !== _step3MappingFilters.grade) return false;

        const assignedCatId = getSubjectCategory(cs.subject, cs.grade);
        if (_step3MappingFilters.categoryId === '__unmapped__' && assignedCatId) return false;
        if (_step3MappingFilters.categoryId !== 'all' && _step3MappingFilters.categoryId !== '__unmapped__' && assignedCatId !== _step3MappingFilters.categoryId) return false;

        if (_step3MappingFilters.search.trim()) {
          const q = _step3MappingFilters.search.trim().toLowerCase();
          const matchSubj = (cs.subject || '').toLowerCase().includes(q);
          const matchTeacher = (cs.teacher || '').toLowerCase().includes(q);
          if (!matchSubj && !matchTeacher) return false;
        }

        return true;
      });

      const tbody = document.getElementById('step3MappingTableBody');
      const selCountEl = document.getElementById('step3SelectedSubjectsCount');
      if (selCountEl) selCountEl.textContent = _step3SelectedSubjectIds.size;

      if (!tbody) return;

      if (filtered.length === 0) {
        tbody.innerHTML = '<tr><td colspan="9" class="p-8 text-center text-slate-400 font-bold">조건에 해당하는 과목이 없습니다.</td></tr>';
        return;
      }

      tbody.innerHTML = filtered.map((cs) => {
        const assignedCatId = getSubjectCategory(cs.subject, cs.grade);
        const assignedCat = assignedCatId ? categories.find(c => c.id === assignedCatId) : null;
        const color = assignedCat ? (STEP3_COLOR_SCHEMES[assignedCat.color] || STEP3_COLOR_SCHEMES.blue) : null;
        const rowId = `${cs.grade}::${cs.subject}`;
        const isChecked = _step3SelectedSubjectIds.has(rowId);

        let selectOptions = '<option value="">-- 미지정 --</option>';
        categories.forEach(c => {
          selectOptions += `<option value="${c.id}" ${assignedCatId === c.id ? 'selected' : ''}>${c.name}</option>`;
        });

        let statusBadge = '';
        if (cs.source === '사전데이터' || cs.status === '사전데이터') {
          statusBadge = '<span class="px-1.5 py-0.2 rounded text-[10px] font-black bg-indigo-100 text-indigo-800 border border-indigo-200" title="사전 데이터에 업로드된 기이수 개설 과목">사전데이터</span>';
        } else if (cs.status === '폐강') {
          statusBadge = '<span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-rose-100 text-rose-800">폐강</span>';
        } else {
          statusBadge = '<span class="px-1.5 py-0.2 rounded text-[10px] font-bold bg-emerald-100 text-emerald-800">개설</span>';
        }

        const catSelectorBg = assignedCat ? (color ? color.badge : 'bg-slate-100') : 'bg-slate-100 text-slate-500';

        return `
          <tr class="hover:bg-slate-50/80 transition-colors">
            <td class="py-2.5 px-3 text-center">
              <input type="checkbox" onchange="window.toggleStep3SubjectSelect('${rowId}', this.checked)" ${isChecked ? 'checked' : ''} class="rounded border-slate-300 text-indigo-600 focus:ring-indigo-500">
            </td>
            <td class="py-2.5 px-3 text-center font-bold text-slate-700">${cs.grade}</td>
            <td class="py-2.5 px-3 text-center font-bold text-slate-600">${cs.semester}학기</td>
            <td class="py-2.5 px-3 text-center font-medium text-slate-500">${cs.category || '선택'}</td>
            <td class="py-2.5 px-4 font-black text-slate-900">${cs.subject}</td>
            <td class="py-2.5 px-3 text-center font-bold text-slate-600">${cs.hours || 0}</td>
            <td class="py-2.5 px-3 text-center font-bold text-slate-700">${cs.teacher || '-'}</td>
            <td class="py-2.5 px-3 text-center">${statusBadge}</td>
            <td class="py-2.5 px-4">
              <select onchange="window.handleStep3SubjectCategoryChange('${cs.grade}', '${cs.subject}', this.value)" class="text-xs font-bold rounded-lg px-2.5 py-1 border border-slate-300 ${catSelectorBg} focus:ring-2 focus:ring-indigo-400 cursor-pointer">
                ${selectOptions}
              </select>
            </td>
          </tr>
        `;
      }).join('');
    }

    function toggleStep3SubjectSelect(rowId, checked) {
      if (checked) {
        _step3SelectedSubjectIds.add(rowId);
      } else {
        _step3SelectedSubjectIds.delete(rowId);
      }
      const selCountEl = document.getElementById('step3SelectedSubjectsCount');
      if (selCountEl) selCountEl.textContent = _step3SelectedSubjectIds.size;
    }
    window.toggleStep3SubjectSelect = toggleStep3SubjectSelect;

    function toggleStep3SelectAllSubjects(checked) {
      const subjects = getAllCurriculumSubjectsForStep3();
      if (checked) {
        subjects.forEach(cs => {
          _step3SelectedSubjectIds.add(`${cs.grade}::${cs.subject}`);
        });
      } else {
        _step3SelectedSubjectIds.clear();
      }
      renderStep3SubjectMappingTable();
    }
    window.toggleStep3SelectAllSubjects = toggleStep3SelectAllSubjects;

    function handleStep3SubjectCategoryChange(grade, subject, categoryId) {
      const sData = getStep3Data();
      if (!sData.mappings) sData.mappings = {};
      if (!sData.manualMappings) sData.manualMappings = {};
      if (!sData.explicitlyUnmapped) sData.explicitlyUnmapped = {};

      const key = `${grade}::${subject}`;
      const cleanSubj = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(subject) : String(subject).replace(/[\(\[].*?[\)\]]/g, '').trim();
      const normSubject = (typeof normalizeSubject === 'function') ? normalizeSubject(cleanSubj) : cleanSubj.replace(/\s+/g, '');
      const cleanKey = `${grade}::${cleanSubj}`;
      const normKey = `${grade}::${normSubject}`;

      if (categoryId) {
        delete sData.explicitlyUnmapped[key];
        delete sData.explicitlyUnmapped[cleanKey];
        delete sData.explicitlyUnmapped[normKey];
        delete sData.explicitlyUnmapped[subject];
        delete sData.explicitlyUnmapped[cleanSubj];
        delete sData.explicitlyUnmapped[normSubject];

        sData.mappings[key] = categoryId;
        sData.mappings[subject] = categoryId;
        sData.mappings[normKey] = categoryId;
        sData.mappings[normSubject] = categoryId;

        sData.manualMappings[key] = true;
        sData.manualMappings[subject] = true;
        sData.manualMappings[normKey] = true;
        sData.manualMappings[normSubject] = true;

        if (typeof syncSubjectToCustomMaster === 'function') {
          syncSubjectToCustomMaster(cleanSubj, categoryId, sData);
        }
      } else {
        delete sData.mappings[key];
        delete sData.mappings[cleanKey];
        delete sData.mappings[subject];
        delete sData.mappings[cleanSubj];
        delete sData.mappings[normKey];
        delete sData.mappings[normSubject];

        delete sData.manualMappings[key];
        delete sData.manualMappings[cleanKey];
        delete sData.manualMappings[subject];
        delete sData.manualMappings[cleanSubj];
        delete sData.manualMappings[normKey];
        delete sData.manualMappings[normSubject];

        if (grade) {
          sData.explicitlyUnmapped[key] = true;
          sData.explicitlyUnmapped[cleanKey] = true;
          sData.explicitlyUnmapped[normKey] = true;
        } else {
          sData.explicitlyUnmapped[subject] = true;
          sData.explicitlyUnmapped[cleanSubj] = true;
          sData.explicitlyUnmapped[normSubject] = true;
        }
      }

      saveStep3Data(sData);
      // window._step3LastValidationResult = null;
      renderStep3SubjectMappingTable();
    }
    window.handleStep3SubjectCategoryChange = handleStep3SubjectCategoryChange;

    function batchAssignStep3Categories() {
      if (_step3SelectedSubjectIds.size === 0) {
        alert('먼저 교과군을 지정할 과목들의 체크박스를 선택해주세요.');
        return;
      }
      const selectEl = document.getElementById('step3BatchCategorySelect');
      const targetCatId = selectEl ? selectEl.value : '';
      if (!targetCatId) {
        alert('일괄 적용할 교과군을 선택해주세요.');
        return;
      }

      const sData = getStep3Data();
      if (!sData.mappings) sData.mappings = {};
      if (!sData.explicitlyUnmapped) sData.explicitlyUnmapped = {};

      _step3SelectedSubjectIds.forEach(rowId => {
        const parts = rowId.split('::');
        const grade = parts[0];
        const subject = parts[1];
        const cleanSubj = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(subject) : String(subject).replace(/[\(\[].*?[\)\]]/g, '').trim();
        const normSubject = (typeof normalizeSubject === 'function') ? normalizeSubject(cleanSubj) : cleanSubj.replace(/\s+/g, '');
        if (targetCatId === '__clear__') {
          delete sData.mappings[rowId];
          delete sData.mappings[subject];
          sData.explicitlyUnmapped[rowId] = true;
          sData.explicitlyUnmapped[`${grade}::${cleanSubj}`] = true;
          sData.explicitlyUnmapped[`${grade}::${normSubject}`] = true;
        } else {
          delete sData.explicitlyUnmapped[rowId];
          delete sData.explicitlyUnmapped[`${grade}::${cleanSubj}`];
          delete sData.explicitlyUnmapped[`${grade}::${normSubject}`];
          sData.mappings[rowId] = targetCatId;
          if (!sData.mappings[subject]) {
            sData.mappings[subject] = targetCatId;
          }
        }
      });

      _step3SelectedSubjectIds.clear();
      saveStep3Data(sData);
      // window._step3LastValidationResult = null;
      renderStep3SubjectMappingTable();
      alert('선택한 과목의 교과군이 일괄 적용되었습니다.');
    }
    window.batchAssignStep3Categories = batchAssignStep3Categories;


    // Modal Category Management
    window._step3ModalCurColor = 'blue';
    window._step3ModalCurRuleValues = { minCount: 1, maxCount: 4, exactCount: 2 };

    function renderStep3ModalColorPicker(activeColor = 'blue') {
      window._step3ModalCurColor = activeColor;
      const picker = document.getElementById('step3CategoryModalColorPicker');
      if (!picker) return;

      picker.innerHTML = Object.keys(STEP3_COLOR_SCHEMES).map(cKey => {
        const col = STEP3_COLOR_SCHEMES[cKey];
        const isSel = col.key === activeColor;
        return `
          <button type="button" onclick="window.selectStep3ModalColor('${col.key}')" class="px-2.5 py-1 rounded-lg text-xs font-bold flex items-center gap-1.5 transition ${col.badge} ${isSel ? 'ring-2 ' + col.ring + ' font-black shadow-xs' : 'opacity-70 hover:opacity-100'}">
            <span class="w-2.5 h-2.5 rounded-full ${col.dot}"></span>
            <span>${col.label}</span>
          </button>
        `;
      }).join('');
    }

    function selectStep3ModalColor(cKey) {
      renderStep3ModalColorPicker(cKey);
    }
    window.selectStep3ModalColor = selectStep3ModalColor;

    function openStep3CategoryModal(catId = null) {
      const modal = document.getElementById('step3CategoryModal');
      if (!modal) return;

      const idInput = document.getElementById('step3CategoryModalId');
      const nameInput = document.getElementById('step3CategoryModalName');
      const gradeSelect = document.getElementById('step3CategoryModalGrade');
      const semSelect = document.getElementById('step3CategoryModalSemester');
      const titleEl = document.getElementById('step3CategoryModalTitle');

      const sData = getStep3Data();
      const cat = catId ? (sData.categories || []).find(c => c.id === catId) : null;

      if (idInput) idInput.value = cat ? cat.id : '';
      if (nameInput) nameInput.value = cat ? cat.name : '';
      if (gradeSelect) gradeSelect.value = cat ? cat.targetGrade : '전체';
      if (semSelect) semSelect.value = cat ? cat.targetSemester : 'all';

      if (titleEl) {
        titleEl.innerHTML = cat 
          ? `<span>✏️ 교과군 및 선택 조건 수정: ${cat.name}</span>`
          : `<span>🏷️ 새 교과군 및 선택 조건 등록</span>`;
      }

      renderStep3ModalColorPicker(cat ? cat.color : 'blue');

      const ruleType = cat ? cat.ruleType : 'min';
      const radio = document.querySelector(`input[name="step3CategoryRuleType"][value="${ruleType}"]`);
      if (radio) radio.checked = true;

      window._step3ModalCurRuleValues = {
        minCount: cat ? (cat.minCredits ?? cat.minCount ?? 4) : 4,
        maxCount: cat ? (cat.maxCredits ?? cat.maxCount ?? 12) : 12,
        minCredits: cat ? (cat.minCredits ?? cat.minCount ?? 4) : 4,
        maxCredits: cat ? (cat.maxCredits ?? cat.maxCount ?? 12) : 12
      };

      updateStep3ModalRuleInputs();

      modal.classList.remove('hidden');
      if (nameInput) nameInput.focus();
    }
    window.openStep3CategoryModal = openStep3CategoryModal;

    function closeStep3CategoryModal() {
      const modal = document.getElementById('step3CategoryModal');
      if (modal) modal.classList.add('hidden');
    }
    window.closeStep3CategoryModal = closeStep3CategoryModal;

    function updateStep3ModalRuleInputs() {
      const selectedRadio = document.querySelector('input[name="step3CategoryRuleType"]:checked');
      const rType = selectedRadio ? selectedRadio.value : 'min';
      const container = document.getElementById('step3ModalRuleCountContainer');
      if (!container) return;

      if (rType === 'none') {
        container.innerHTML = `<span class="text-xs font-bold text-slate-500 italic py-1">선택 조건 없음 (학생 자율 선택)</span>`;
      } else if (rType === 'min') {
        container.innerHTML = `
          <span class="text-xs font-bold text-slate-700">최소</span>
          <input type="number" id="step3InputMinCount" value="${window._step3ModalCurRuleValues.minCredits ?? window._step3ModalCurRuleValues.minCount ?? 4}" min="1" max="100" oninput="window.updateStep3ModalSummaryPreview()" class="w-20 text-xs border border-indigo-300 rounded-lg px-2.5 py-1 font-black text-center focus:ring-2 focus:ring-indigo-400">
          <span class="text-xs font-bold text-slate-700">학점 이상</span>
        `;
      } else if (rType === 'max') {
        container.innerHTML = `
          <span class="text-xs font-bold text-slate-700">최대</span>
          <input type="number" id="step3InputMaxCount" value="${window._step3ModalCurRuleValues.maxCredits ?? window._step3ModalCurRuleValues.maxCount ?? 12}" min="1" max="100" oninput="window.updateStep3ModalSummaryPreview()" class="w-20 text-xs border border-indigo-300 rounded-lg px-2.5 py-1 font-black text-center focus:ring-2 focus:ring-indigo-400">
          <span class="text-xs font-bold text-slate-700">학점 이하</span>
        `;
      }

      updateStep3ModalSummaryPreview();
    }
    window.updateStep3ModalRuleInputs = updateStep3ModalRuleInputs;

    function updateStep3ModalSummaryPreview() {
      const selectedRadio = document.querySelector('input[name="step3CategoryRuleType"]:checked');
      const rType = selectedRadio ? selectedRadio.value : 'min';
      const grade = document.getElementById('step3CategoryModalGrade')?.value || '전체';
      const sem = document.getElementById('step3CategoryModalSemester')?.value || 'all';

      const minVal = parseInt(document.getElementById('step3InputMinCount')?.value || 4, 10);
      const maxVal = parseInt(document.getElementById('step3InputMaxCount')?.value || 12, 10);

      window._step3ModalCurRuleValues = { minCount: minVal, maxCount: maxVal, minCredits: minVal, maxCredits: maxVal };

      const dummyCat = {
        targetGrade: grade,
        targetSemester: sem,
        ruleType: rType,
        minCredits: minVal,
        maxCredits: maxVal,
        minCount: minVal,
        maxCount: maxVal
      };

      const previewEl = document.getElementById('step3ModalRuleSummaryPreview');
      if (previewEl) previewEl.textContent = formatStep3RuleDesc(dummyCat);
    }
    window.updateStep3ModalSummaryPreview = updateStep3ModalSummaryPreview;

    function saveStep3CategoryFromModal() {
      const idInput = document.getElementById('step3CategoryModalId');
      const nameInput = document.getElementById('step3CategoryModalName');
      const gradeSelect = document.getElementById('step3CategoryModalGrade');
      const semSelect = document.getElementById('step3CategoryModalSemester');
      const selectedRadio = document.querySelector('input[name="step3CategoryRuleType"]:checked');

      const name = nameInput ? nameInput.value.trim() : '';
      if (!name) {
        alert('교과군 이름을 입력해주세요.');
        if (nameInput) nameInput.focus();
        return;
      }

      const catId = idInput?.value || ('cat_' + Date.now() + '_' + Math.random().toString(36).substr(2, 4));
      const grade = gradeSelect ? gradeSelect.value : '전체';
      const sem = semSelect ? semSelect.value : 'all';
      const rType = selectedRadio ? selectedRadio.value : 'min';

      const minVal = parseInt(document.getElementById('step3InputMinCount')?.value || 4, 10);
      const maxVal = parseInt(document.getElementById('step3InputMaxCount')?.value || 12, 10);

      const sData = getStep3Data();
      if (!Array.isArray(sData.categories)) sData.categories = [];

      const newCat = {
        id: catId,
        name: name,
        color: window._step3ModalCurColor || 'blue',
        targetGrade: grade,
        targetSemester: sem,
        ruleType: rType,
        minCredits: minVal,
        maxCredits: maxVal,
        minCount: minVal,
        maxCount: maxVal
      };

      const existingIdx = sData.categories.findIndex(c => c.id === catId);
      if (existingIdx >= 0) {
        sData.categories[existingIdx] = newCat;
      } else {
        sData.categories.push(newCat);
      }

      saveStep3Data(sData);
      closeStep3CategoryModal();
      // window._step3LastValidationResult = null;
      renderStep3CategoryList();
      renderStep3SubjectMappingTable();
      if (typeof renderScmModal === 'function') renderScmModal();
      if (typeof renderAllGradesCurriculumTable === 'function') renderAllGradesCurriculumTable();
    }
    window.saveStep3CategoryFromModal = saveStep3CategoryFromModal;

    function deleteStep3Category(catId) {
      if (!confirm('이 교과군을 삭제하시겠습니까?\n(해당 교과군에 매핑된 과목 정보도 함께 해제됩니다.)')) return;

      const sData = getStep3Data();
      sData.categories = (sData.categories || []).filter(c => c.id !== catId);

      if (sData.mappings) {
        for (const k in sData.mappings) {
          if (sData.mappings[k] === catId) {
            delete sData.mappings[k];
          }
        }
      }

      saveStep3Data(sData);
      // window._step3LastValidationResult = null;
      renderStep3CategoryList();
      renderStep3SubjectMappingTable();
      if (typeof renderScmModal === 'function') renderScmModal();
      if (typeof renderAllGradesCurriculumTable === 'function') renderAllGradesCurriculumTable();
    }
    window.deleteStep3Category = deleteStep3Category;

    function assignSubjectsByMasterData() {
      const sData = getStep3Data();
      const categories = sData.categories || [];
      if (categories.length === 0) {
        alert('먼저 교과군을 등록해주세요.');
        return;
      }

      if (!confirm('기존에 사용자가 수정·제외한 교과군 과목 배정 내역을 모두 초기화하고, 기준 데이터(2022 개정 교육과정 마스터)에 해당하는 과목만 교과군에 배정합니다.\n(기준 교과군이 없는 과목은 배정되지 않습니다)\n\n계속하시겠습니까?')) {
        return;
      }

      // 사용자가 수정한 배정/제외 내역 모두 초기화
      sData.mappings = {};
      sData.manualMappings = {};
      sData.explicitlyUnmapped = {};
      sData.subjectTypes = {};
      sData._master2022Applied = true;

      applyDefault2022ElectiveMappings(sData);

      // 현재 교육과정/업로드 과목 중 기준 교과군(2022 마스터 및 한국사)에 해당하는 과목만 배치하고, 선택 유형도 함께 반영
      const subjects = getAllCurriculumSubjectsForStep3();
      const histCat = categories.find(c => String(c.name || '').includes('한국사'));
      const activeAY = MultiState?.activeAcademicYear || '2027학년도';
      const allCurrList = (MultiState?.curriculumByAcademicYear?.[activeAY]) || [];
      let assignedCount = 0;
      let typeMatchedCount = 0;

      subjects.forEach(cs => {
        const key = `${cs.grade}::${cs.subject}`;
        const clean = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(cs.subject) : cs.subject;
        const normClean = (typeof normalizeSubject === 'function') ? normalizeSubject(clean) : clean.replace(/\s+/g, '');

        const masterType = getDefault2022SubjectTypeForSubject(clean);
        if (masterType) {
          sData.subjectTypes[key] = masterType;
          sData.subjectTypes[cs.subject] = masterType;
          sData.subjectTypes[normClean] = masterType;
          typeMatchedCount++;
          allCurrList.forEach(cItem => {
            if (!cItem || !cItem.subject) return;
            const cClean = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(cItem.subject) : cItem.subject;
            const cNorm = (typeof normalizeSubject === 'function') ? normalizeSubject(cClean) : cClean.replace(/\s+/g, '');
            if (cNorm === normClean) {
              cItem.subjectType = masterType;
            }
          });
        }

        let targetCatId = null;
        const pdfGroup = getDefault2022GroupForSubject(clean);
        if (pdfGroup) {
          const normPdfG = pdfGroup.replace(/[\s·]/g, '');
          const nonCombinedCats = categories.filter(c => {
            const cn = String(c.name || '').trim();
            return !isCombinedKorEngMathExactName(cn) && !isCombinedLifeLiberalExactName(cn);
          });
          const matched = nonCombinedCats.find(c => {
            const cName = String(c.name || '').trim();
            if (pdfGroup === '국어') return cName === '국어' || cName.includes('국어');
            if (pdfGroup === '수학') return cName === '수학' || cName.includes('수학');
            if (pdfGroup === '영어') return cName === '영어' || cName.includes('영어');
            if (pdfGroup === '사회') return cName.includes('사회');
            if (pdfGroup === '과학') return cName.includes('과학');
            if (pdfGroup === '체육') return cName.includes('체육');
            if (pdfGroup === '예술') return cName.includes('예술');
            return cName.replace(/[\s·]/g, '') === normPdfG || cName.includes(pdfGroup);
          }) || nonCombinedCats.find(c => {
            const cName = String(c.name || '').trim();
            return cName.includes('생활') || cName.includes('교양') || cName.includes('기술') || cName.includes('정보') || cName.includes('제2외국어');
          });
          if (matched) targetCatId = matched.id;
        } else if (histCat && /^한국사/.test(clean)) {
          targetCatId = histCat.id;
        }

        if (targetCatId) {
          sData.mappings[key] = targetCatId;
          sData.mappings[cs.subject] = targetCatId;
          sData.manualMappings[key] = targetCatId;
          sData.manualMappings[cs.subject] = targetCatId;
          assignedCount++;
        }
      });

      saveStep3Data(sData);
      renderStep3CategoryList();
      renderStep3SubjectMappingTable();
      if (typeof renderScmModal === 'function') renderScmModal();
      if (typeof renderAllGradesCurriculumTable === 'function') renderAllGradesCurriculumTable();
      alert(`📚 사용자 수정 내역을 초기화하고, 기준 데이터에 해당하는 과목의 교과군(배정 ${assignedCount}건) 및 선택 유형(반영 ${typeMatchedCount}건)을 함께 적용했습니다.`);
    }
    window.assignSubjectsByMasterData = assignSubjectsByMasterData;

    function openScmCategoryConfigModal() {
      const modal = document.getElementById('scmCategoryConfigModal');
      if (!modal) return;
      window._scmConfigActiveTab = 'master';
      window._scmConfigSelectedGroup = 'all';
      const searchInput = document.getElementById('scmConfigSearchInput');
      if (searchInput) searchInput.value = '';
      setScmCategoryConfigTab('master');
      modal.classList.remove('hidden');
    }
    window.openScmCategoryConfigModal = openScmCategoryConfigModal;

    function closeScmCategoryConfigModal() {
      const modal = document.getElementById('scmCategoryConfigModal');
      if (modal) modal.classList.add('hidden');
    }
    window.closeScmCategoryConfigModal = closeScmCategoryConfigModal;

    function setScmCategoryConfigTab(tab) {
      window._scmConfigActiveTab = tab === 'current' ? 'current' : 'master';
      window._scmConfigSelectedGroup = 'all';

      const btnMaster = document.getElementById('scmConfigTabMaster');
      const btnCurrent = document.getElementById('scmConfigTabCurrent');
      if (btnMaster && btnCurrent) {
        if (window._scmConfigActiveTab === 'master') {
          btnMaster.className = 'px-3 py-1.5 rounded-lg text-xs font-extrabold bg-purple-600 text-white transition cursor-pointer';
          btnCurrent.className = 'px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer';
        } else {
          btnMaster.className = 'px-3 py-1.5 rounded-lg text-xs font-bold text-slate-600 hover:bg-slate-100 transition cursor-pointer';
          btnCurrent.className = 'px-3 py-1.5 rounded-lg text-xs font-extrabold bg-purple-600 text-white transition cursor-pointer';
        }
      }
      renderScmCategoryConfigModal();
    }
    window.setScmCategoryConfigTab = setScmCategoryConfigTab;

    function setScmConfigGroupFilter(groupKey) {
      window._scmConfigSelectedGroup = groupKey || 'all';
      renderScmCategoryConfigModal();
    }
    window.setScmConfigGroupFilter = setScmConfigGroupFilter;

    window.toggleScmConfigAddForm = function(groupName) {
      window._scmConfigAddOpenGroup = (window._scmConfigAddOpenGroup === groupName) ? null : groupName;
      renderScmCategoryConfigModal();
      if (window._scmConfigAddOpenGroup) {
        setTimeout(() => {
          const inp = document.getElementById('scmConfigAddSubjectInput');
          if (inp) inp.focus();
        }, 40);
      }
    };

    window.submitScmConfigAddSubject = function(groupName) {
      const inp = document.getElementById('scmConfigAddSubjectInput');
      const sel = document.getElementById('scmConfigAddTypeSelect');
      if (!inp) return;
      const subject = inp.value.trim();
      if (!subject) {
        alert('추가할 과목명을 입력해주세요.');
        inp.focus();
        return;
      }
      const subjectType = sel ? sel.value : '일반 선택';
      const list = [...getCustomMasterSubjects()];
      const normNew = (typeof normalizeSubject === 'function') ? normalizeSubject(subject) : subject.replace(/\s+/g, '');
      if (list.some(it => ((typeof normalizeSubject === 'function') ? normalizeSubject(it.subject) : it.subject.replace(/\s+/g, '')) === normNew)) {
        alert('이미 사용자 추가 목록에 등록된 과목입니다.');
        return;
      }
      list.push({ group: groupName, subject, subjectType, isCustom: true });
      saveCustomMasterSubjects(list);
      window._scmConfigAddOpenGroup = null;
      renderScmCategoryConfigModal();
    };

    window.deleteCustomMasterSubject = function(subjectName) {
      if (!confirm(`사용자 추가 과목 '${subjectName}'을(를) 기준 데이터에서 삭제하시겠습니까?`)) return;
      const list = getCustomMasterSubjects().filter(it => it.subject !== subjectName);
      saveCustomMasterSubjects(list);
      renderScmCategoryConfigModal();
    };

    function renderScmCategoryConfigModal() {
      const pillsEl = document.getElementById('scmConfigGroupPills');
      const bodyEl = document.getElementById('scmConfigBody');
      const footerEl = document.getElementById('scmConfigFooterSummary');
      if (!pillsEl || !bodyEl) return;

      const sData = getStep3Data();
      const categories = (sData.categories || []).filter(c => !isCombinedKorEngMathExactName(c.name) && !isCombinedLifeLiberalExactName(c.name));
      const query = (document.getElementById('scmConfigSearchInput')?.value || '').trim().toLowerCase();
      const activeTab = window._scmConfigActiveTab || 'master';
      const selectedGroup = window._scmConfigSelectedGroup || 'all';

      const currSubjects = (typeof getAllCurriculumSubjectsForStep3 === 'function') ? getAllCurriculumSubjectsForStep3() : [];
      const currNormSet = new Set(currSubjects.map(cs => {
        const clean = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(cs.subject) : cs.subject;
        return (typeof normalizeSubject === 'function') ? normalizeSubject(clean) : clean.replace(/\s+/g, '');
      }));

      if (activeTab === 'master') {
        const customList = getCustomMasterSubjects().map(it => ({ ...it, isCustom: true }));
        const customNormSet = new Set(customList.map(it => (typeof normalizeSubject === 'function') ? normalizeSubject(it.subject) : String(it.subject || '').replace(/\s+/g, '')));
        const baseItems = [
          ...(typeof DEFAULT_2022_ELECTIVE_MASTER !== 'undefined' ? DEFAULT_2022_ELECTIVE_MASTER : []),
          { group: '국어', subject: '공통국어1', subjectType: '공통' },
          { group: '국어', subject: '공통국어2', subjectType: '공통' },
          { group: '수학', subject: '공통수학1', subjectType: '공통' },
          { group: '수학', subject: '공통수학2', subjectType: '공통' },
          { group: '영어', subject: '공통영어1', subjectType: '공통' },
          { group: '영어', subject: '공통영어2', subjectType: '공통' },
          { group: '사회', subject: '통합사회1', subjectType: '공통' },
          { group: '사회', subject: '통합사회2', subjectType: '공통' },
          { group: '과학', subject: '통합과학1', subjectType: '공통' },
          { group: '과학', subject: '통합과학2', subjectType: '공통' },
          { group: '과학', subject: '과학탐구실험1', subjectType: '공통' },
          { group: '과학', subject: '과학탐구실험2', subjectType: '공통' },
          { group: '한국사', subject: '한국사1 (한국사* 규칙)', subjectType: '공통' },
          { group: '한국사', subject: '한국사2 (한국사* 규칙)', subjectType: '공통' }
        ].filter(it => {
          const n = (typeof normalizeSubject === 'function') ? normalizeSubject(it.subject) : String(it.subject || '').replace(/\s+/g, '');
          return !customNormSet.has(n);
        });
        const masterItems = [...baseItems, ...customList];

        const groupOrder = [];
        const groupMap = new Map();
        masterItems.forEach(item => {
          if (!groupMap.has(item.group)) {
            groupMap.set(item.group, []);
            groupOrder.push(item.group);
          }
          groupMap.get(item.group).push(item);
        });

        const resolveMappedCategory = (groupName) => {
          if (groupName === '국어') return categories.find(c => c.name === '국어' || c.name.includes('국어'));
          if (groupName === '수학') return categories.find(c => c.name === '수학' || c.name.includes('수학'));
          if (groupName === '영어') return categories.find(c => c.name === '영어' || c.name.includes('영어'));
          if (groupName === '사회') return categories.find(c => c.name.includes('사회'));
          if (groupName === '과학') return categories.find(c => c.name.includes('과학'));
          if (groupName === '체육') return categories.find(c => c.name.includes('체육'));
          if (groupName === '예술') return categories.find(c => c.name.includes('예술'));
          if (groupName === '한국사') return categories.find(c => c.name.includes('한국사'));
          return categories.find(c => c.name.includes(groupName))
            || categories.find(c => c.name.includes('생활') || c.name.includes('교양') || c.name.includes('기술') || c.name.includes('정보') || c.name.includes('제2외국어'));
        };

        // Pills
        pillsEl.innerHTML = [
          `<button type="button" onclick="window.setScmConfigGroupFilter('all')" class="px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${selectedGroup === 'all' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">전체 (${masterItems.length})</button>`,
          ...groupOrder.map(g => {
            const cnt = groupMap.get(g).length;
            const active = selectedGroup === g;
            return `<button type="button" onclick="window.setScmConfigGroupFilter('${escapeHtml(g)}')" class="px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${active ? 'bg-purple-600 text-white' : 'bg-purple-50 text-purple-800 hover:bg-purple-100 border border-purple-200/70'}">${escapeHtml(g)} (${cnt})</button>`;
          })
        ].join('');

        let totalMatched = 0;
        const sections = [];

        groupOrder.forEach(g => {
          if (selectedGroup !== 'all' && selectedGroup !== g) return;
          const items = groupMap.get(g).filter(item => {
            if (!query) return true;
            return item.subject.toLowerCase().includes(query)
              || g.toLowerCase().includes(query)
              || (item.subjectType || '').toLowerCase().includes(query);
          });
          if (items.length === 0) return;

          totalMatched += items.length;
          const mappedCat = resolveMappedCategory(g);
          const mappedBadge = mappedCat
            ? `<span class="text-[11px] px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 font-bold">➔ 배정 대상 교과군: ${escapeHtml(mappedCat.name)}</span>`
            : `<span class="text-[11px] px-2 py-0.5 rounded-full bg-amber-50 text-amber-700 border border-amber-200 font-bold">⚠️ 매칭되는 등록 교과군 없음</span>`;

          const typeBadgeClass = (t) => {
            if (t === '일반 선택') return 'bg-sky-50 text-sky-700 border-sky-200';
            if (t === '진로 선택') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
            if (t === '융합 선택') return 'bg-purple-50 text-purple-700 border-purple-200';
            return 'bg-slate-100 text-slate-700 border-slate-200';
          };

          const chipsHtml = items.map(item => {
            const cleanName = item.subject.replace(/\s*\(.*?\)\s*/g, '').trim();
            const normName = (typeof normalizeSubject === 'function') ? normalizeSubject(cleanName) : cleanName.replace(/\s+/g, '');
            const inCurr = currNormSet.has(normName);
            return `
              <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border ${inCurr ? 'bg-indigo-50/50 border-indigo-200' : (item.isCustom ? 'bg-amber-50/40 border-amber-200' : 'bg-white border-slate-200')} shadow-3xs">
                <div class="flex items-center gap-1.5 min-w-0">
                  <span class="text-xs font-bold text-slate-800 truncate">${escapeHtml(item.subject)}</span>
                  ${inCurr ? '<span class="shrink-0 text-[10px] px-1.5 py-0.2 rounded bg-indigo-600 text-white font-bold">편성됨</span>' : ''}
                  ${item.isCustom ? '<span class="shrink-0 text-[10px] px-1.5 py-0.2 rounded bg-amber-100 text-amber-800 border border-amber-300 font-bold">추가</span>' : ''}
                </div>
                <div class="flex items-center gap-1 shrink-0">
                  <span class="text-[10px] px-1.5 py-0.5 rounded border font-bold ${typeBadgeClass(item.subjectType)}">${escapeHtml(item.subjectType || '')}</span>
                  ${item.isCustom ? `<button type="button" onclick="window.deleteCustomMasterSubject('${escapeHtml(item.subject).replace(/'/g, "\\'")}')" class="text-[10px] text-rose-500 hover:text-rose-700 font-bold px-1 cursor-pointer" title="사용자 추가 과목 삭제">✕</button>` : ''}
                </div>
              </div>
            `;
          }).join('');

          const isAddOpen = window._scmConfigAddOpenGroup === g;
          const addFormHtml = isAddOpen ? `
            <div class="flex flex-wrap items-center gap-2 p-2.5 bg-purple-50/60 border border-purple-200 rounded-xl">
              <input type="text" id="scmConfigAddSubjectInput" onkeydown="if(event.key==='Enter'){window.submitScmConfigAddSubject('${escapeHtml(g).replace(/'/g, "\\'")}');}" placeholder="${escapeHtml(g)} 교과군에 추가할 과목명 입력..." class="flex-1 min-w-[160px] text-xs bg-white border border-purple-300 rounded-lg px-2.5 py-1.5 font-bold focus:border-purple-500 outline-none" />
              <select id="scmConfigAddTypeSelect" class="text-xs bg-white border border-purple-300 rounded-lg px-2 py-1.5 font-bold text-slate-700 outline-none">
                <option value="일반 선택">일반 선택</option>
                <option value="진로 선택">진로 선택</option>
                <option value="융합 선택">융합 선택</option>
                <option value="공통">공통</option>
              </select>
              <button type="button" onclick="window.submitScmConfigAddSubject('${escapeHtml(g).replace(/'/g, "\\'")}')" class="px-3 py-1.5 bg-purple-600 hover:bg-purple-700 text-white rounded-lg text-xs font-bold transition cursor-pointer">추가</button>
              <button type="button" onclick="window.toggleScmConfigAddForm(null)" class="px-2.5 py-1.5 bg-white hover:bg-slate-100 text-slate-600 border border-slate-300 rounded-lg text-xs font-bold transition cursor-pointer">취소</button>
            </div>
          ` : '';

          sections.push(`
            <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
              <div class="flex flex-wrap items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div class="flex items-center gap-2">
                  <span class="text-sm font-black text-slate-800">📁 ${escapeHtml(g)}</span>
                  <button type="button" onclick="window.toggleScmConfigAddForm('${escapeHtml(g).replace(/'/g, "\\'")}')" class="w-5 h-5 rounded-md bg-purple-100 hover:bg-purple-600 text-purple-700 hover:text-white font-black text-xs flex items-center justify-center transition cursor-pointer shadow-3xs" title="${escapeHtml(g)} 교과군에 과목 추가">+</button>
                  <span class="text-[11px] px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-bold">${items.length}과목</span>
                </div>
                ${mappedBadge}
              </div>
              ${addFormHtml}
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                ${chipsHtml}
              </div>
            </div>
          `);
        });

        bodyEl.innerHTML = sections.length > 0
          ? sections.join('')
          : '<div class="text-center py-12 text-sm text-slate-400 font-medium">검색 조건에 맞는 기준 과목이 없습니다.</div>';

        if (footerEl) {
          footerEl.textContent = `기준 데이터 ${groupOrder.length}개 교과군 · 표시된 과목 ${totalMatched}개 (파란색 '편성됨' 표시는 현재 학교 편제에 포함된 과목)`;
        }
      } else {
        // Current assigned subjects per registered category
        const catGroups = categories.map(cat => ({ id: cat.id, name: cat.name, subjects: [] }));
        const unmappedList = [];

        currSubjects.forEach(cs => {
          const catId = (typeof getSubjectCategory === 'function') ? getSubjectCategory(cs.subject, cs.grade) : null;
          const target = catGroups.find(g => g.id === catId);
          if (target) {
            target.subjects.push(cs);
          } else {
            unmappedList.push(cs);
          }
        });

        const allTabs = [
          ...catGroups,
          ...(unmappedList.length > 0 ? [{ id: '__unmapped__', name: '미배정 (대기)', subjects: unmappedList }] : [])
        ];

        pillsEl.innerHTML = [
          `<button type="button" onclick="window.setScmConfigGroupFilter('all')" class="px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${selectedGroup === 'all' ? 'bg-slate-800 text-white' : 'bg-slate-100 text-slate-700 hover:bg-slate-200'}">전체 (${currSubjects.length})</button>`,
          ...allTabs.map(g => {
            const active = selectedGroup === g.id;
            return `<button type="button" onclick="window.setScmConfigGroupFilter('${escapeHtml(g.id)}')" class="px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${active ? 'bg-purple-600 text-white' : 'bg-purple-50 text-purple-800 hover:bg-purple-100 border border-purple-200/70'}">${escapeHtml(g.name)} (${g.subjects.length})</button>`;
          })
        ].join('');

        let totalMatched = 0;
        const sections = [];

        allTabs.forEach(g => {
          if (selectedGroup !== 'all' && selectedGroup !== g.id) return;
          const items = g.subjects.filter(cs => {
            if (!query) return true;
            return (cs.subject || '').toLowerCase().includes(query)
              || (g.name || '').toLowerCase().includes(query)
              || (cs.grade || '').toLowerCase().includes(query);
          });
          if (items.length === 0 && query) return;
          if (items.length === 0 && selectedGroup === 'all' && g.subjects.length === 0) {
            // Still show empty registered categories when not searching
          }

          totalMatched += items.length;
          const chipsHtml = items.length > 0
            ? items.map(cs => `
              <div class="flex items-center justify-between gap-2 px-3 py-2 rounded-xl border border-slate-200 bg-white shadow-3xs">
                <span class="text-xs font-bold text-slate-800 truncate">${escapeHtml(cs.subject)}</span>
                <span class="shrink-0 text-[10px] px-1.5 py-0.5 rounded bg-slate-100 text-slate-600 border border-slate-200 font-bold">${escapeHtml(cs.grade || '')}</span>
              </div>
            `).join('')
            : '<div class="text-xs text-slate-400 italic py-1">배정된 과목이 없습니다.</div>';

          sections.push(`
            <div class="bg-white rounded-2xl border border-slate-200 p-4 shadow-2xs space-y-3">
              <div class="flex items-center justify-between gap-2 pb-2 border-b border-slate-100">
                <div class="flex items-center gap-2">
                  <span class="text-sm font-black text-slate-800">🏷️ ${escapeHtml(g.name)}</span>
                  <span class="text-[11px] px-2 py-0.5 rounded-full ${g.id === '__unmapped__' ? 'bg-amber-100 text-amber-800' : 'bg-indigo-50 text-indigo-700'} font-bold">${items.length}과목</span>
                </div>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2">
                ${chipsHtml}
              </div>
            </div>
          `);
        });

        bodyEl.innerHTML = sections.length > 0
          ? sections.join('')
          : '<div class="text-center py-12 text-sm text-slate-400 font-medium">표시할 교과군 또는 과목이 없습니다.</div>';

        if (footerEl) {
          footerEl.textContent = `등록된 교과군 ${categories.length}개 · 표시된 과목 ${totalMatched}개 (미배정 ${unmappedList.length}개)`;
        }
      }
    }
    window.renderScmCategoryConfigModal = renderScmCategoryConfigModal;

    function generateDefaultStep3Categories() {
      const sData = getStep3Data();
      if (sData.categories && sData.categories.length > 0) {
        if (!confirm('기존 교과군 목록이 있습니다. 표준 교과군(국어, 수학, 영어, 국어/영어/수학, 사회, 과학, 체육, 예술, 생활·교양·기술·가정·정보·제2외국어, 한국사)을 추가/업데이트하시겠습니까?')) return;
      }

      // 1. 기존 명칭 마이그레이션 ('생활·교양' -> '생활·교양·기술·가정·정보·제2외국어', '탐구 (사회)' -> '사회', '탐구 (과학)' -> '과학')
      (sData.categories || []).forEach(c => {
        if (c.name === '생활·교양' || c.name === '생활 교양') {
          c.name = '생활·교양·기술·가정·정보·제2외국어';
        } else if (c.name === '탐구 (사회)' || c.name === '탐구(사회)') {
          c.name = '사회';
        } else if (c.name === '탐구 (과학)' || c.name === '탐구(과학)') {
          c.name = '과학';
        }
      });

      const defaults = createDefaultStep3Categories();
      defaults.forEach(d => {
        if (!sData.categories.some(c => c.name === d.name)) {
          sData.categories.push(d);
        }
      });

      // Set active category to first one if not set
      if (!window._scmActiveCategoryId && sData.categories.length > 0) {
        window._scmActiveCategoryId = sData.categories[0].id;
      }

      saveStep3Data(sData);
      applyDefault2022ElectiveMappings(sData);
      // window._step3LastValidationResult = null;
      renderStep3CategoryList();
      renderStep3SubjectMappingTable();
      if (typeof renderScmModal === 'function') renderScmModal();
      if (typeof renderAllGradesCurriculumTable === 'function') renderAllGradesCurriculumTable();
      alert('✅ 표준 교과군(국어, 수학, 영어, 국어/영어/수학, 사회, 과학, 체육, 예술, 생활·교양·기술·가정·정보·제2외국어, 한국사)이 즉시 생성 및 배정되었습니다!');
    }
    window.generateDefaultStep3Categories = generateDefaultStep3Categories;

    function exportStep3ValidationExcel() {
      const lastResult = window._step3LastValidationResult || runStep3Validation(false);
      if (!lastResult || !lastResult.results || lastResult.results.length === 0) {
        alert('다운로드할 검증 데이터가 없습니다. 먼저 학생 수강신청 엑셀 파일을 업로드해주세요.');
        return;
      }

      const acadYear = (typeof getActiveAcademicYearName === 'function')
        ? getActiveAcademicYearName()
        : (MultiState?.activeAcademicYear || '2027학년도');
      const targetGrade = (_step3ResultFilters.grade && _step3ResultFilters.grade !== 'all') 
        ? _step3ResultFilters.grade 
        : ((MultiState && MultiState.activeGrade !== '전체') ? MultiState.activeGrade : '3학년');

      const sData = getStep3Data();
      const categories = sData.categories || [];
      const wb = XLSX.utils.book_new();

      const fontKo = '맑은 고딕';
      const pastelBorder = {
        top: { style: 'thin', color: { rgb: 'CBD5E1' } },
        bottom: { style: 'thin', color: { rgb: 'CBD5E1' } },
        left: { style: 'thin', color: { rgb: 'CBD5E1' } },
        right: { style: 'thin', color: { rgb: 'CBD5E1' } }
      };
      const pastelBorderThick = {
        top: { style: 'medium', color: { rgb: '6366F1' } },
        bottom: { style: 'medium', color: { rgb: '6366F1' } },
        left: { style: 'thin', color: { rgb: 'CBD5E1' } },
        right: { style: 'thin', color: { rgb: 'CBD5E1' } }
      };

      // 텍스트 분량(줄바꿈 및 자동 줄바꿈)에 따른 행 높이 동적 계산 헬퍼 (모든 시트 공용)
      function getVisualWidth(str) {
        let w = 0;
        const s = String(str || '');
        for (let i = 0; i < s.length; i++) {
          w += (s.charCodeAt(i) > 127) ? 1.95 : 1;
        }
        return w;
      }

      function calcWrappedLineCount(text, colWch) {
        if (!text) return 1;
        const usableWch = Math.max(colWch - 3, 8);
        const lines = String(text).split('\n');
        let count = 0;
        lines.forEach(line => {
          const vw = getVisualWidth(line.trim());
          count += vw > 0 ? Math.ceil(vw / usableWch) : 1;
        });
        return Math.max(count, 1);
      }

      // Helper function to build a structured pastel-themed worksheet matching 📋 학생별 교과군 선택 조건 검증 결과 명단
      function buildStructuredValidationSheet(studentList, sheetGradeTitle, subNote = '') {
        const rows = [];
        const merges = [];
        const LAST_COL = 5; // 6개 항목 (0 ~ 5)

        // Title row: exact required format 'nnnn학년도 n학년 1,2학기 학생별 교육과정 점검 결과'
        const mainTitle = `[상지대관령고등학교] ${acadYear} ${sheetGradeTitle} 1,2학기 학생별 교육과정 점검 결과`;
        rows.push([mainTitle]);
        merges.push({ s: { r: 0, c: 0 }, e: { r: 0, c: LAST_COL } });

        // Subtitle row: guidance for homeroom teachers
        const todayStr = new Date().toLocaleDateString('ko-KR');
        const subTitle = subNote || `※ 학급 담임 교사 학생 지도용 안내 자료 | 발행일: ${todayStr} | 상지대관령고등학교 교육과정위원회`;
        rows.push([subTitle]);
        merges.push({ s: { r: 1, c: 0 }, e: { r: 1, c: LAST_COL } });

        // Stats summary row
        const totalCnt = studentList.length;
        const passCnt = studentList.filter(s => s.isPass).length;
        const violCnt = studentList.filter(s => s.hasViol).length;
        const dupCnt = studentList.filter(s => s.hasDup).length;
        const needCnt = studentList.filter(s => !s.isPass).length;
        rows.push([`■ 점검 현황: 총 ${totalCnt}명 (이수조건 충족: ${passCnt}명, 점검·지도 대상: ${needCnt}명 [교과군 위반 ${violCnt}명, 중복신청 ${dupCnt}명])`]);
        merges.push({ s: { r: 2, c: 0 }, e: { r: 2, c: LAST_COL } });

        // Notice row
        rows.push([`※ 안내: 검증 상태가 '위반' 또는 '중복'인 학생은 해당 사유 및 선택 과목을 확인하여 담임 선생님 지도 및 수강 정정을 진행해주시기 바랍니다.`]);
        merges.push({ s: { r: 3, c: 0 }, e: { r: 3, c: LAST_COL } });

        // Header row: 화면의 '📋 학생별 교과군 선택 조건 검증 결과 명단'과 100% 동일한 항목 구성 (위반·중복 단일 컬럼 통합)
        rows.push([
          '학년',
          '반/번호',
          '학생명',
          '검증 상태',
          '해당 교과군 선택 과목',
          '전체 선택 과목 (1학기 / 2학기)'
        ]);

        // Data rows
        studentList.forEach((st) => {
          // 1) 검증 상태 (위반/중복 줄바꿈 표시)
          let statusText = '정상';
          if (st.hasViol && st.hasDup) {
            statusText = `위반 ${st.violations.length}\n중복 ${st.dupList.length}`;
          } else if (st.hasViol) {
            statusText = `위반 ${st.violations.length}`;
          } else if (st.hasDup) {
            statusText = `중복 ${st.dupList.length}`;
          }

          // 2) 점검 필요 내역 (위반 교과군 + 과목 중복 신청 통합)
          const issueParts = [];
          if (st.hasViol && st.violations && st.violations.length > 0) {
            const vText = st.violations.map(v => {
              const catName = v.category ? v.category.name : '교과군';
              const ruleDesc = v.ruleDesc || '';
              const cleanReason = String(v.reason || '').replace(/^.*\(([^)]+)\)$/, '$1').replace(/^🚨\s*/, '');
              return `[교과군 위반] ${catName} (${ruleDesc})\n  🚨 ${cleanReason}`;
            }).join('\n\n');
            issueParts.push(vText);
          }
          if (st.hasDup && st.dupList && st.dupList.length > 0) {
            const dText = st.dupList.map(d => {
              return `[과목 중복 신청] ${d.subject} (${d.semester}학기 / ${d.sourceLabel})`;
            }).filter((v, i, a) => a.indexOf(v) === i).join('\n');
            issueParts.push(dText);
          }
          const issueText = issueParts.length > 0 ? issueParts.join('\n\n') : '✅ 정상 (조건 충족 및 중복 없음)';

          // 3) 해당 교과군 선택 과목 (구체적 과목명 및 사전 기이수 과목)
          let chosenInCatText = '-';
          const targetEvals = (st.hasViol && st.violations && st.violations.length > 0)
            ? st.violations
            : (st.evaluations || []).filter(e => !e.isViolated && e.allSubjects && e.allSubjects.length > 0);
          if (targetEvals.length > 0) {
            chosenInCatText = targetEvals.map(v => {
              const catName = v.category ? v.category.name : '교과군';
              const totalCnt = (v.allSubjects && v.allSubjects.length > 0) ? v.allSubjects.length : (v.subjects || []).length;
              if (totalCnt === 0) {
                return `[${catName}] 해당 교과군 이수/선택 과목 없음 (0개)`;
              }
              const parts = [];
              if (v.subjects && v.subjects.length > 0) {
                parts.push(`선택 (${v.subjects.length}개): ${v.subjects.join(', ')}`);
              }
              if (v.priorSubjects && v.priorSubjects.length > 0) {
                parts.push(`[기이수] (${v.priorSubjects.length}개): ${v.priorSubjects.join(', ')}`);
              }
              return `[${catName}] 총 인정 ${totalCnt}개 (${parts.join(' / ')})`;
            }).join('\n');
          }

          // 4) 전체 선택 과목 (1학기 / 2학기) - 교과군별 분류 표시
          const formatGroupedCoursesForExcel = (subjList) => {
            if (!Array.isArray(subjList) || subjList.length === 0) return '선택 없음';
            const sDataExcel = (typeof getStep3Data === 'function') ? getStep3Data() : { categories: [] };
            const catsExcel = (sDataExcel.categories || []).filter(c => !(typeof isCombinedKorEngMathExactName === 'function' && isCombinedKorEngMathExactName(c.name)) && !(typeof isCombinedLifeLiberalExactName === 'function' && isCombinedLifeLiberalExactName(c.name)));
            const buckets = new Map();
            subjList.forEach(s => {
              const cId = (typeof getSubjectCategory === 'function') ? getSubjectCategory(s, st.grade) : null;
              const cat = cId ? catsExcel.find(c => c.id === cId) : null;
              const key = cat ? cat.id : '__unassigned__';
              if (!buckets.has(key)) buckets.set(key, { name: cat ? cat.name : '미지정', subjects: [] });
              buckets.get(key).subjects.push(s);
            });
            const orderedKeys = [
              ...catsExcel.map(c => c.id).filter(id => buckets.has(id)),
              ...(buckets.has('__unassigned__') ? ['__unassigned__'] : [])
            ];
            return orderedKeys.map(k => {
              const b = buckets.get(k);
              return `[${b.name}] ${b.subjects.join(', ')}`;
            }).join(' / ');
          };
          const sem1Str = formatGroupedCoursesForExcel(st.sem1);
          const sem2Str = formatGroupedCoursesForExcel(st.sem2);
          const allCoursesText = `1학기: ${sem1Str}\n2학기: ${sem2Str}`;

          const combinedCatText = (chosenInCatText && chosenInCatText !== '-')
            ? `${issueText}\n\n${chosenInCatText}`
            : issueText;

          rows.push([
            st.grade,
            `${st.classNum}반 ${st.studentNum}번`,
            st.name,
            statusText,
            combinedCatText,
            allCoursesText
          ]);
        });

        // Summary footer row
        rows.push([
          '합계',
          '',
          `총 ${totalCnt}명`,
          `정상 ${passCnt}명 / 점검 ${needCnt}명`,
          `위반 ${violCnt}명, 중복 ${dupCnt}명`,
          ''
        ]);
        const sumRowIdx = rows.length - 1;
        merges.push({ s: { r: sumRowIdx, c: 0 }, e: { r: sumRowIdx, c: 1 } });

        const ws = XLSX.utils.aoa_to_sheet(rows);
        ws['!merges'] = merges;

        // Column widths (6개 항목 최적화)
        const colWidths = [
          { wch: 9 },  // 0: 학년
          { wch: 12 }, // 1: 반/번호
          { wch: 12 }, // 2: 학생명
          { wch: 13 }, // 3: 검증 상태
          { wch: 58 }, // 4: 해당 교과군 선택 과목 (점검 필요 내역 + 구체적 과목명)
          { wch: 54 }  // 5: 전체 선택 과목 (1학기 / 2학기)
        ];
        ws['!cols'] = colWidths;

        // Row heights (모든 시트의 각 행마다 텍스트 분량에 맞춰 자동 조절)
        const rowHeights = [
          { hpt: 34 }, // Title
          { hpt: 20 }, // Subtitle
          { hpt: 22 }, // Stats
          { hpt: 20 }, // Notice
          { hpt: 28 }  // Table header
        ];
        for (let i = 0; i < studentList.length; i++) {
          const dataRow = rows[5 + i] || [];
          const linesStatus = calcWrappedLineCount(dataRow[3], colWidths[3].wch);
          const linesChosen = calcWrappedLineCount(dataRow[4], colWidths[4].wch);
          const linesAll    = calcWrappedLineCount(dataRow[5], colWidths[5].wch);
          const maxLines = Math.max(1, linesStatus, linesChosen, linesAll);
          const dynamicHpt = Math.max(28, maxLines * 16 + 12);
          rowHeights.push({ hpt: dynamicHpt });
        }
        rowHeights.push({ hpt: 26 }); // Footer
        ws['!rows'] = rowHeights;

        // Page setup for printing: A4 Landscape, Fit to 1 page wide
        ws['!pageSetup'] = {
          paperSize: 9,            // A4
          orientation: 'landscape', // 가로 방향
          fitToWidth: 1,
          fitToPage: true
        };
        ws['!printOptions'] = { horizontalCentered: true };
        ws['!margins'] = { left: 0.35, right: 0.35, top: 0.45, bottom: 0.45, header: 0.2, footer: 0.2 };

        // Apply Pastel Styles
        // Title (Row 0)
        for (let c = 0; c <= LAST_COL; c++) {
          const ref = XLSX.utils.encode_cell({ r: 0, c });
          if (!ws[ref]) ws[ref] = { t: 's', v: '' };
          ws[ref].s = {
            font: { name: fontKo, sz: 14, bold: true, color: { rgb: '1E293B' } },
            fill: { fgColor: { rgb: 'EEF2FF' } }, // Pastel soft indigo
            alignment: { horizontal: 'center', vertical: 'center' },
            border: {
              top: { style: 'medium', color: { rgb: '6366F1' } },
              bottom: { style: 'thin', color: { rgb: 'C7D2FE' } },
              left: { style: 'medium', color: { rgb: '6366F1' } },
              right: { style: 'medium', color: { rgb: '6366F1' } }
            }
          };
        }

        // Subtitle (Row 1)
        for (let c = 0; c <= LAST_COL; c++) {
          const ref = XLSX.utils.encode_cell({ r: 1, c });
          if (!ws[ref]) ws[ref] = { t: 's', v: '' };
          ws[ref].s = {
            font: { name: fontKo, sz: 9, color: { rgb: '64748B' } },
            fill: { fgColor: { rgb: 'F8FAFC' } },
            alignment: { horizontal: 'center', vertical: 'center' },
            border: {
              left: { style: 'medium', color: { rgb: '6366F1' } },
              right: { style: 'medium', color: { rgb: '6366F1' } },
              bottom: { style: 'thin', color: { rgb: 'E2E8F0' } }
            }
          };
        }

        // Stats (Row 2)
        for (let c = 0; c <= LAST_COL; c++) {
          const ref = XLSX.utils.encode_cell({ r: 2, c });
          if (!ws[ref]) ws[ref] = { t: 's', v: '' };
          ws[ref].s = {
            font: { name: fontKo, sz: 9.5, bold: true, color: { rgb: '334155' } },
            fill: { fgColor: { rgb: 'F1F5F9' } },
            alignment: { horizontal: 'center', vertical: 'center' },
            border: {
              left: { style: 'medium', color: { rgb: '6366F1' } },
              right: { style: 'medium', color: { rgb: '6366F1' } },
              bottom: { style: 'thin', color: { rgb: 'E2E8F0' } }
            }
          };
        }

        // Notice (Row 3)
        for (let c = 0; c <= LAST_COL; c++) {
          const ref = XLSX.utils.encode_cell({ r: 3, c });
          if (!ws[ref]) ws[ref] = { t: 's', v: '' };
          ws[ref].s = {
            font: { name: fontKo, sz: 8.5, color: { rgb: '94A3B8' }, italic: true },
            fill: { fgColor: { rgb: 'F8FAFC' } },
            alignment: { horizontal: 'center', vertical: 'center' },
            border: {
              left: { style: 'medium', color: { rgb: '6366F1' } },
              right: { style: 'medium', color: { rgb: '6366F1' } },
              bottom: { style: 'medium', color: { rgb: '94A3B8' } }
            }
          };
        }

        // Header (Row 4)
        for (let c = 0; c <= LAST_COL; c++) {
          const ref = XLSX.utils.encode_cell({ r: 4, c });
          if (!ws[ref]) ws[ref] = { t: 's', v: '' };
          ws[ref].s = {
            font: { name: fontKo, sz: 10, bold: true, color: { rgb: '1E293B' } },
            fill: { fgColor: { rgb: 'E0E7FF' } }, // Pastel lavender/indigo header
            alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
            border: pastelBorderThick
          };
        }

        // Data Rows (Row 5 to 5 + studentList.length - 1)
        studentList.forEach((st, idx) => {
          const r = 5 + idx;
          const isEven = (idx % 2 === 0);

          let rowBg = isEven ? 'FFFFFF' : 'F8FAFC';
          let statusColor = '059669'; // Emerald
          let statusBg = isEven ? 'F0FDF4' : 'DCFCE7';

          if (st.hasViol && st.hasDup) {
            rowBg = isEven ? 'FFF1F2' : 'FFE4E6'; // Pastel pink/rose
            statusColor = '9F1239';
            statusBg = 'FECDD3';
          } else if (st.hasViol) {
            rowBg = isEven ? 'FFF1F2' : 'FFE4E6'; // Pastel rose
            statusColor = 'BE123C';
            statusBg = 'FFE4E6';
          } else if (st.hasDup) {
            rowBg = isEven ? 'FFFBEB' : 'FEF3C7'; // Pastel amber
            statusColor = 'B45309';
            statusBg = 'FEF3C7';
          }

          for (let c = 0; c <= LAST_COL; c++) {
            const ref = XLSX.utils.encode_cell({ r, c });
            if (!ws[ref]) ws[ref] = { t: 's', v: '' };

            const isCenterCol = [0, 1, 2, 3].includes(c);
            let cellFont = { name: fontKo, sz: 9.5, color: { rgb: '334155' } };
            let cellBg = rowBg;

            if (c === 2) { // 학생명
              cellFont = { name: fontKo, sz: 10, bold: true, color: { rgb: '0F172A' } };
            } else if (c === 3) { // 검증 상태
              cellFont = { name: fontKo, sz: 9.5, bold: true, color: { rgb: statusColor } };
              cellBg = statusBg;
            } else if (c === 4 && !st.isPass) { // 해당 교과군 선택 과목 (점검 필요 내역 + 구체적 과목명)
              const issueColor = st.hasViol ? '9F1239' : 'B45309';
              cellFont = { name: fontKo, sz: 9, bold: true, color: { rgb: issueColor } };
            }

            ws[ref].s = {
              font: cellFont,
              fill: { fgColor: { rgb: cellBg } },
              alignment: {
                horizontal: isCenterCol ? 'center' : 'left',
                vertical: 'center',
                wrapText: !isCenterCol || c === 3
              },
              border: pastelBorder
            };
          }
        });

        // Summary footer (sumRowIdx)
        for (let c = 0; c <= LAST_COL; c++) {
          const ref = XLSX.utils.encode_cell({ r: sumRowIdx, c });
          if (!ws[ref]) ws[ref] = { t: 's', v: '' };
          ws[ref].s = {
            font: { name: fontKo, sz: 9.5, bold: true, color: { rgb: '1E293B' } },
            fill: { fgColor: { rgb: 'E2E8F0' } },
            alignment: { horizontal: 'center', vertical: 'center' },
            border: pastelBorderThick
          };
        }

        return ws;
      }

      // Filter target students by selected grade (or all if 'all')
      const targetGradeStudents = (targetGrade === 'all')
        ? lastResult.results
        : lastResult.results.filter(st => st.grade === targetGrade);

      const displayGradeTitle = (targetGrade === 'all') ? '2·3학년' : targetGrade;

      // Sheet 1: Total grade sheet
      const wsMain = buildStructuredValidationSheet(targetGradeStudents, `${displayGradeTitle} 전체`);
      XLSX.utils.book_append_sheet(wb, wsMain, `${displayGradeTitle}_전체_점검결과`.substring(0, 31));

      // Sheets 2..N: Per-class sheets for homeroom teachers
      const classMap = {};
      targetGradeStudents.forEach(st => {
        const cls = String(st.classNum || '1');
        if (!classMap[cls]) classMap[cls] = [];
        classMap[cls].push(st);
      });

      const sortedClassKeys = Object.keys(classMap).sort((a, b) => (parseInt(a, 10) || 0) - (parseInt(b, 10) || 0));
      sortedClassKeys.forEach(cls => {
        const classStudents = classMap[cls];
        const classSheetTitle = `${displayGradeTitle} ${cls}반`;
        const classSubNote = `※ ${displayGradeTitle} ${cls}반 담임 선생님 지도용 안내 자료 | 발행일: ${new Date().toLocaleDateString('ko-KR')} | 학생 확인 후 지도 바랍니다.`;
        const wsClass = buildStructuredValidationSheet(classStudents, classSheetTitle, classSubNote);
        XLSX.utils.book_append_sheet(wb, wsClass, `${displayGradeTitle}_${cls}반`.substring(0, 31));
      });

      // Sheet N+1: Students needing guidance (violations or duplicates)
      const needGuidanceList = targetGradeStudents.filter(st => !st.isPass);
      if (needGuidanceList.length > 0) {
        const guidanceTitle = `${displayGradeTitle} 지도대상자(위반·중복)`;
        const guidanceNote = `※ 교과군 이수조건 위반 및 동일·기이수 중복 신청 학생 명단 (총 ${needGuidanceList.length}명 집중 점검 지도용)`;
        const wsGuidance = buildStructuredValidationSheet(needGuidanceList, guidanceTitle, guidanceNote);
        XLSX.utils.book_append_sheet(wb, wsGuidance, '지도대상_학생명단(위반·중복)');
      }

      // Sheet N+2: Category standards reference table (교과군별_과목_지정기준 탭도 동일하게 행 높이 및 스타일 적용)
      const sRefData = [];
      sRefData.push([`[상지대관령고등학교] ${acadYear} 교육과정 과목별 교과군 지정 기준표`]);
      sRefData.push([`등록 교과군: ${categories.length}개 군 | 매핑 과목 수: ${Object.keys(sData.mappings || {}).length}개 | 출력일: ${new Date().toLocaleDateString('ko-KR')}`]);
      sRefData.push(['학년', '학기', '구분', '과목명', '배정 교과군', '교과군 조건', '단위(시수)', '담당교사', '개설상태']);

      const currSubjects = getAllCurriculumSubjectsForStep3();
      currSubjects.forEach(cs => {
        const catId = getSubjectCategory(cs.subject, cs.grade);
        const cat = catId ? categories.find(c => c.id === catId) : null;
        sRefData.push([
          cs.grade,
          cs.semester + '학기',
          cs.category || '선택',
          cs.subject,
          cat ? cat.name : '미지정',
          cat ? formatStep3RuleDesc(cat) : '-',
          cs.hours || 0,
          cs.teacher || '',
          cs.status || '개설'
        ]);
      });

      const wsRef = XLSX.utils.aoa_to_sheet(sRefData);
      wsRef['!merges'] = [
        { s: { r: 0, c: 0 }, e: { r: 0, c: 8 } },
        { s: { r: 1, c: 0 }, e: { r: 1, c: 8 } }
      ];
      const refColWidths = [
        { wch: 9 }, { wch: 9 }, { wch: 10 }, { wch: 24 }, { wch: 28 }, { wch: 32 }, { wch: 11 }, { wch: 16 }, { wch: 11 }
      ];
      wsRef['!cols'] = refColWidths;

      const refRowHeights = [
        { hpt: 32 }, // Title
        { hpt: 20 }, // Subtitle
        { hpt: 26 }  // Header
      ];
      for (let r = 3; r < sRefData.length; r++) {
        const rowArr = sRefData[r] || [];
        let maxL = 1;
        for (let c = 0; c <= 8; c++) {
          maxL = Math.max(maxL, calcWrappedLineCount(rowArr[c], refColWidths[c].wch));
        }
        refRowHeights.push({ hpt: Math.max(24, maxL * 15 + 8) });
      }
      wsRef['!rows'] = refRowHeights;

      for (let r = 0; r < sRefData.length; r++) {
        for (let c = 0; c <= 8; c++) {
          const ref = XLSX.utils.encode_cell({ r, c });
          if (!wsRef[ref]) wsRef[ref] = { t: 's', v: '' };
          if (r === 0) {
            wsRef[ref].s = {
              font: { name: fontKo, sz: 13, bold: true, color: { rgb: '1E293B' } },
              fill: { fgColor: { rgb: 'EEF2FF' } },
              alignment: { horizontal: 'center', vertical: 'center' },
              border: pastelBorderThick
            };
          } else if (r === 1) {
            wsRef[ref].s = {
              font: { name: fontKo, sz: 9, color: { rgb: '64748B' } },
              fill: { fgColor: { rgb: 'F8FAFC' } },
              alignment: { horizontal: 'center', vertical: 'center' },
              border: pastelBorder
            };
          } else if (r === 2) {
            wsRef[ref].s = {
              font: { name: fontKo, sz: 10, bold: true, color: { rgb: '1E293B' } },
              fill: { fgColor: { rgb: 'E0E7FF' } },
              alignment: { horizontal: 'center', vertical: 'center', wrapText: true },
              border: pastelBorderThick
            };
          } else {
            const isEven = (r % 2 === 1);
            const isCenter = [0, 1, 2, 6, 7, 8].includes(c);
            wsRef[ref].s = {
              font: { name: fontKo, sz: 9.5, color: { rgb: '334155' } },
              fill: { fgColor: { rgb: isEven ? 'FFFFFF' : 'F8FAFC' } },
              alignment: { horizontal: isCenter ? 'center' : 'left', vertical: 'center', wrapText: true },
              border: pastelBorder
            };
          }
        }
      }

      XLSX.utils.book_append_sheet(wb, wsRef, '교과군별_과목_지정기준');

      const fileName = (typeof buildExportFileName === 'function') 
        ? buildExportFileName(`${displayGradeTitle}_1,2학기_학생별_교육과정_점검결과`, 'xlsx')
        : `${acadYear} ${displayGradeTitle}_1,2학기_학생별_교육과정_점검결과.xlsx`;

      if (typeof window.saveExcelFile === 'function') {
        window.saveExcelFile(wb, fileName);
      } else {
        XLSX.writeFile(wb, fileName);
      }
    }
    window.exportStep3ValidationExcel = exportStep3ValidationExcel;

    // =========================================================================
    // 3단계 메인 탭 전환 컨트롤러 (교과군 선택조건 검증 vs 학기별 이수학점 점검)
    // =========================================================================
    window._step3ActiveMainTab = 'category';

    function switchStep3MainTab(tab) {
      if (tab === 'creditAudit') {
        if (typeof window.loadCreditAuditHeaderConfig === 'function') window.loadCreditAuditHeaderConfig();
        if (typeof window.initCreditAuditDropZone === 'function') window.initCreditAuditDropZone();
        window.loadCreditAuditHeaderConfig();
      }
      window._step3ActiveMainTab = tab;
      const btnCat = document.getElementById('step3MainTabBtnCategory');
      const btnAudit = document.getElementById('step3MainTabBtnCreditAudit');
      const viewCat = document.getElementById('step3MainTabViewCategory');
      const viewAudit = document.getElementById('step3MainTabViewCreditAudit');

      const activeClasses = ['bg-gradient-to-r', 'from-purple-600', 'to-indigo-700', 'text-white', 'shadow-md', 'ring-2', 'ring-purple-300'];
      const inactiveClasses = ['bg-white', 'hover:bg-slate-100', 'text-slate-700', 'border', 'border-slate-300', 'shadow-2xs'];

      if (tab === 'category') {
        if (btnCat) {
          btnCat.classList.remove(...inactiveClasses);
          btnCat.classList.add(...activeClasses);
        }
        if (btnAudit) {
          btnAudit.classList.remove(...activeClasses);
          btnAudit.classList.add(...inactiveClasses);
        }
        if (viewCat) viewCat.classList.remove('hidden');
        if (viewAudit) viewAudit.classList.add('hidden');
      } else {
        if (btnAudit) {
          btnAudit.classList.remove(...inactiveClasses);
          btnAudit.classList.add(...activeClasses);
        }
        if (btnCat) {
          btnCat.classList.remove(...activeClasses);
          btnCat.classList.add(...inactiveClasses);
        }
        if (viewAudit) viewAudit.classList.remove('hidden');
        if (viewCat) viewCat.classList.add('hidden');

        // 학기별 점검 탭 진입: 기준 학점 복원 후, 전입생 적용 상태면 최신 1단계 데이터로 즉시 재계산
        if (MultiState.creditAuditRequired && typeof restoreCreditAuditStateFromMulti === 'function') {
          if (!(MultiState.transferAnalysisApplied && Array.isArray(MultiState.registeredTransferStudents) && MultiState.registeredTransferStudents.length > 0)) {
            restoreCreditAuditStateFromMulti();
          } else {
            ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2'].forEach(k => {
              const inp = document.getElementById('caCredit-' + k);
              if (inp && MultiState.creditAuditRequired[k] !== undefined) {
                inp.value = String(MultiState.creditAuditRequired[k]);
              }
            });
          }
        }
        if (MultiState.transferAnalysisApplied && Array.isArray(MultiState.registeredTransferStudents) && MultiState.registeredTransferStudents.length > 0) {
          applyTransferStudentAnalysis();
        } else if (window._creditAuditStudents && window._creditAuditStudents.length > 0) {
          renderCreditAuditTable();
        } else if (Array.isArray(MultiState.creditAuditStudents) && MultiState.creditAuditStudents.length > 0) {
          restoreCreditAuditStateFromMulti();
        } else if (typeof renderTransferCategorySummaryTable === 'function') {
          renderTransferCategorySummaryTable();
        }
      }
    }
    window.switchStep3MainTab = switchStep3MainTab;

    // =========================================================================
    // 학기별 이수학점 점검 시스템 (Credit Audit System) 컨트롤러
    // =========================================================================
    window._creditAuditStudents = [];
    window._creditAuditFilter = 'all';

    function saveCreditAuditStateToMulti() {
      if (typeof MultiState === 'undefined' || !MultiState) return;
      try {
        MultiState.creditAuditRequired = getCreditAuditRequired();
        MultiState.creditAuditStudents = (window._creditAuditStudents || []).map(st => {
          const clone = { ...st };
          delete clone.seenCourses; // Set 객체는 JSON 직렬화 제외
          return clone;
        });
        const fileInfo = document.getElementById('creditAuditFileInfo');
        const fileNameSpan = document.getElementById('creditAuditFileName');
        if (fileInfo && !fileInfo.classList.contains('hidden') && fileNameSpan) {
          MultiState.creditAuditFileSummary = fileNameSpan.textContent || '';
        } else {
          MultiState.creditAuditFileSummary = '';
        }
        if (typeof saveAllState === 'function') saveAllState();
      } catch (e) {
        console.warn('saveCreditAuditStateToMulti skipped:', e);
      }
    }
    window.saveCreditAuditStateToMulti = saveCreditAuditStateToMulti;

    function restoreCreditAuditStateFromMulti() {
      if (typeof MultiState === 'undefined' || !MultiState) return;
      try {
        if (MultiState.creditAuditRequired && typeof MultiState.creditAuditRequired === 'object') {
          ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2'].forEach(k => {
            const inp = document.getElementById('caCredit-' + k);
            if (inp && MultiState.creditAuditRequired[k] !== undefined) {
              inp.value = String(MultiState.creditAuditRequired[k]);
            }
          });
        }
        if (Array.isArray(MultiState.creditAuditStudents) && MultiState.creditAuditStudents.length > 0) {
          window._creditAuditStudents = JSON.parse(JSON.stringify(MultiState.creditAuditStudents));
        }
        if (MultiState.creditAuditFileSummary) {
          const fileInfo = document.getElementById('creditAuditFileInfo');
          const fileNameSpan = document.getElementById('creditAuditFileName');
          if (fileInfo && fileNameSpan) {
            fileNameSpan.textContent = MultiState.creditAuditFileSummary;
            fileInfo.classList.remove('hidden');
          }
        }
        recalculateCreditAudit(false);
      } catch (e) {
        console.warn('restoreCreditAuditStateFromMulti skipped:', e);
      }
    }
    window.restoreCreditAuditStateFromMulti = restoreCreditAuditStateFromMulti;

    function getCreditAuditRequired() {
      return {
        '1-1': parseInt(document.getElementById('caCredit-1-1')?.value || 29, 10),
        '1-2': parseInt(document.getElementById('caCredit-1-2')?.value || 29, 10),
        '2-1': parseInt(document.getElementById('caCredit-2-1')?.value || 29, 10),
        '2-2': parseInt(document.getElementById('caCredit-2-2')?.value || 29, 10),
        '3-1': parseInt(document.getElementById('caCredit-3-1')?.value || 29, 10),
        '3-2': parseInt(document.getElementById('caCredit-3-2')?.value || 29, 10)
      };
    }

    function resetCreditAuditDefaults() {
      ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2'].forEach(k => {
        const inp = document.getElementById('caCredit-' + k);
        if (inp) inp.value = '29';
      });
      recalculateCreditAudit();
    }
    window.resetCreditAuditDefaults = resetCreditAuditDefaults;

    function openCreditAuditSettingsModal() {
      const modal = document.getElementById('caCreditSettingsModal');
      if (modal) modal.classList.remove('hidden');
    }
    window.openCreditAuditSettingsModal = openCreditAuditSettingsModal;

    function closeCreditAuditSettingsModal() {
      const modal = document.getElementById('caCreditSettingsModal');
      if (modal) modal.classList.add('hidden');
      recalculateCreditAudit();
    }
    window.closeCreditAuditSettingsModal = closeCreditAuditSettingsModal;

    function recalculateCreditAudit(shouldSave = true) {
      const req = getCreditAuditRequired();
      ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2'].forEach(k => {
        const th = document.getElementById('caTh-' + k);
        if (th) th.textContent = `(기준 ${req[k]})`;
      });

      const summaryEl = document.getElementById('caCreditAppliedSummary');
      if (summaryEl) {
        summaryEl.textContent = `적용 기준: 1-1(${req['1-1']}) · 1-2(${req['1-2']}) · 2-1(${req['2-1']}) · 2-2(${req['2-2']}) · 3-1(${req['3-1']}) · 3-2(${req['3-2']})`;
      }
      const badgeEl = document.getElementById('caCreditSummaryBadge');
      if (badgeEl) {
        const all29 = Object.values(req).every(v => v === 29);
        badgeEl.textContent = all29 ? '기본 29학점 기준' : '사용자 맞춤 기준';
      }

      renderCreditAuditTable();
      if (shouldSave) saveCreditAuditStateToMulti();
    }
    window.recalculateCreditAudit = recalculateCreditAudit;

    // 1. 현재 시스템 데이터(1단계 1·2학년 교과학습발달상황 + 수강신청 조사)에서 학기별 이수학점 자동 분석
    function runCreditAuditFromCurrentSystem(targetGrade = null) {
      const { grade2Students, grade3Students } = getStep3StudentsData();
      const priorDataG2 = getPriorDataForGrade('2학년');
      const priorDataG3 = getPriorDataForGrade('3학년');
      const curriculumAll = (typeof getAllGradesCurriculum === 'function') ? getAllGradesCurriculum() : [];

      const creditMap = new Map();
      curriculumAll.forEach(c => {
        if (c.subject) creditMap.set(c.subject, Number(c.hours) || 4);
      });

      const studentMap = new Map();

      const registerStudent = (st, defaultGrade) => {
        if (!st || !st.name) return null;
        const grade = st.grade || defaultGrade || '2학년';
        const cNum = String(st.classNum || '1').replace(/[^0-9]/g, '');
        const sNum = String(st.studentNum || '01').replace(/[^0-9]/g, '');
        const sName = (st.name || '').trim();
        const key = `${grade}::${cNum}::${sNum}::${sName}`;

        if (!studentMap.has(key)) {
          studentMap.set(key, {
            id: st.id || ('ca_' + key),
            grade: grade,
            classNum: cNum || '1',
            studentNum: sNum || '01',
            studentIdStr: `${cNum}-${sNum.padStart(2, '0')}`,
            name: sName,
            sem1: Array.isArray(st.sem1) ? [...st.sem1] : [],
            sem2: Array.isArray(st.sem2) ? [...st.sem2] : [],
            credits: { '1-1': 0, '1-2': 0, '2-1': 0, '2-2': 0, '3-1': 0, '3-2': 0 },
            subjects: [],
            seenCourses: new Set()
          });
        }
        return studentMap.get(key);
      };

      // 1) 수강신청 조사 및 1단계 교과학습발달상황 학생 등록 (학년별 선택 실행 지원)
      const allowG2 = !targetGrade || targetGrade === 'all' || targetGrade === '2학년';
      const allowG3 = !targetGrade || targetGrade === 'all' || targetGrade === '3학년';

      if (allowG2) {
        grade2Students.forEach(st => registerStudent(st, '2학년'));
        if (priorDataG2 && Array.isArray(priorDataG2.students)) {
          priorDataG2.students.forEach(st => registerStudent(st, '2학년'));
        }
        if (MultiState.activeGrade === '2학년' && AppState.students && Array.isArray(AppState.students)) {
          AppState.students.forEach(st => registerStudent(st, '2학년'));
        }
      }

      if (allowG3) {
        grade3Students.forEach(st => registerStudent(st, '3학년'));
        if (priorDataG3 && Array.isArray(priorDataG3.students)) {
          priorDataG3.students.forEach(st => registerStudent(st, '3학년'));
        }
        if (MultiState.activeGrade === '3학년' && AppState.students && Array.isArray(AppState.students)) {
          AppState.students.forEach(st => registerStudent(st, '3학년'));
        }
      }

      // 학생별 1단계 교과학습발달상황(1학년, 2학년) 기이수 학점 및 수강신청 조사 학점 정밀 집계
      studentMap.forEach(stObj => {
        const cNum = stObj.classNum;
        const sNum = stObj.studentNum;
        const sName = stObj.name;
        const sGrade = stObj.grade;

        // 사전 데이터(교과학습발달상황) 매칭
        let priorSt = null;
        if (sGrade === '2학년') {
          if (priorDataG2?.students) priorSt = findMatchingPriorStudent(priorDataG2.students, cNum, sNum, sName);
        } else {
          if (priorDataG3?.students) priorSt = findMatchingPriorStudent(priorDataG3.students, cNum, sNum, sName);
          if (!priorSt && priorDataG2?.students) priorSt = findMatchingPriorStudent(priorDataG2.students, cNum, sNum, sName);
        }
        if (!priorSt && AppState.priorData?.students) {
          priorSt = findMatchingPriorStudent(AppState.priorData.students, cNum, sNum, sName);
        }

        // [핵심] 1단계에서 입력한 1학년과 2학년의 교과학습발달상황 그대로 가져오기
        if (priorSt && Array.isArray(priorSt.courseDetails)) {
          priorSt.courseDetails.forEach(cd => {
            if (!cd || !cd.subject) return;
            const cleanSubj = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(cd.subject) : cd.subject;
            
            let semKey = '';

            if (sGrade === '2학년') {
              // 현 1학년 (시스템상 '2학년'):
              // 학생편성현황(2학기 수강 슬롯)으로 업로드된 과목은 '1-2', 교과학습발달상황(1학기)은 '1-1'로 매핑
              const isExplicitSem2Placement = (cd.source === '학생편성현황' || Number(cd.uploadSem) === 2 || Number(cd.semester) === 2);
              semKey = isExplicitSem2Placement ? '1-2' : '1-1';
            } else {
              // 현 2학년 (시스템상 '3학년'):
              // 1단계 '학생편성현황'(현재 진행중인 2학기) 데이터는 '2-2'로 매핑
              const isExplicitSem2Placement = (cd.source === '학생편성현황' || Number(cd.uploadSem) === 2);
              if (isExplicitSem2Placement) {
                semKey = '2-2';
              } else {
                const isGrade1 = cd.grade && String(cd.grade).includes('1');
                if (isGrade1) {
                  // 1학년 과목: 1학기 / 2학기 정밀 판별 (연도 '2026'의 2와 혼동 방지)
                  const semRawStr = String(cd.semester || cd.uploadSem || '').trim();
                  const isSem2 = /2\s*학기|(?:^|[^\d])2(?:$|[^\d])/.test(semRawStr) || cd.uploadSem === 2;
                  semKey = isSem2 ? '1-2' : '1-1';
                } else {
                  // 2학년 교과학습발달상황 과목은 2학년 1학기('2-1')
                  semKey = '2-1';
                }
              }
            }

            const courseKey = `${semKey}::${cleanSubj}`;
            if (!stObj.seenCourses.has(courseKey)) {
              stObj.seenCourses.add(courseKey);
              const gNum = semKey.split('-')[0];
              const cr = parseFloat(cd.credit) || (typeof getStep3SubjectCredit === 'function' ? getStep3SubjectCredit(cleanSubj, `${gNum}학년`) : (creditMap.get(cleanSubj) || 4));
              if (stObj.credits[semKey] !== undefined) {
                stObj.credits[semKey] += cr;
              }
              stObj.subjects.push({ subject: cleanSubj, credit: cr, sem: semKey });
            }
          });
        }

        // [요구사항 반영]: 학기별 이수학점 점검은 1단계에서 업로드한 1·2학년의 교과학습발달상황 순수 기이수 학점만 점검하며,
        // 아직 진행되지 않은 미래 학기의 수강신청 조사 과목 및 편제표 과목은 합산하지 않습니다.
      });

      const auditList = Array.from(studentMap.values()).sort((a, b) => {
        if (a.grade !== b.grade) return a.grade.localeCompare(b.grade);
        const cA = parseInt(a.classNum, 10) || 0;
        const cB = parseInt(b.classNum, 10) || 0;
        if (cA !== cB) return cA - cB;
        const sA = parseInt(a.studentNum, 10) || 0;
        const sB = parseInt(b.studentNum, 10) || 0;
        if (sA !== sB) return sA - sB;
        return a.name.localeCompare(b.name, 'ko');
      });

      window._creditAuditStudents = auditList;
      renderCreditAuditTable();
      saveCreditAuditStateToMulti();
    }
    window.runCreditAuditFromCurrentSystem = runCreditAuditFromCurrentSystem;
    // 학년별 이수학점 점검 명시적 실행 함수
    function runCreditAuditForGrade(targetGrade = 'all') {
      window._creditAuditGradeFilter = targetGrade;
      runCreditAuditFromCurrentSystem(targetGrade);
    }
    window.runCreditAuditForGrade = runCreditAuditForGrade;


    // 1-2. 엑셀 필수 열 제목 사용자 설정 및 유연한 매칭 로직
    const DEFAULT_CA_HEADER_CONFIG = {
      name: '성명, 이름, 학생명',
      grade: '학년',
      semester: '학기',
      credit: '단위수, 단위, 학점, 시수, 이수학점, 이수단위',
      class: '반, 학급',
      number: '번호',
      subject: '과목명, 교과목, 과목'
    };

    function loadCreditAuditHeaderConfig() {
      try {
        const saved = localStorage.getItem('ca_custom_header_config');
        const cfg = saved ? JSON.parse(saved) : DEFAULT_CA_HEADER_CONFIG;
        const setVal = (id, val) => {
          const el = document.getElementById(id);
          if (el && val !== undefined) el.value = val;
        };
        setVal('caColName', cfg.name || DEFAULT_CA_HEADER_CONFIG.name);
        setVal('caColGrade', cfg.grade || DEFAULT_CA_HEADER_CONFIG.grade);
        setVal('caColSemester', cfg.semester || DEFAULT_CA_HEADER_CONFIG.semester);
        setVal('caColCredit', cfg.credit || DEFAULT_CA_HEADER_CONFIG.credit);
        setVal('caColClass', cfg.class || DEFAULT_CA_HEADER_CONFIG.class);
        setVal('caColNumber', cfg.number || DEFAULT_CA_HEADER_CONFIG.number);
        setVal('caColSubject', cfg.subject || DEFAULT_CA_HEADER_CONFIG.subject);
      } catch (e) {
        console.warn('loadCreditAuditHeaderConfig error:', e);
      }
    }
    window.loadCreditAuditHeaderConfig = loadCreditAuditHeaderConfig;

    function saveCreditAuditHeaderConfig() {
      try {
        const getVal = (id, def) => (document.getElementById(id)?.value || def).trim();
        const cfg = {
          name: getVal('caColName', DEFAULT_CA_HEADER_CONFIG.name),
          grade: getVal('caColGrade', DEFAULT_CA_HEADER_CONFIG.grade),
          semester: getVal('caColSemester', DEFAULT_CA_HEADER_CONFIG.semester),
          credit: getVal('caColCredit', DEFAULT_CA_HEADER_CONFIG.credit),
          class: getVal('caColClass', DEFAULT_CA_HEADER_CONFIG.class),
          number: getVal('caColNumber', DEFAULT_CA_HEADER_CONFIG.number),
          subject: getVal('caColSubject', DEFAULT_CA_HEADER_CONFIG.subject)
        };
        localStorage.setItem('ca_custom_header_config', JSON.stringify(cfg));
        
        // 현재 업로드된 파일이 있다면 새 열 제목 설정으로 즉시 재분석!
        if (window._lastCreditAuditRawRows && window._lastCreditAuditRawRows.length > 0) {
          processCreditAuditRows(window._lastCreditAuditRawRows);
        }
      } catch (e) {
        console.warn('saveCreditAuditHeaderConfig error:', e);
      }
    }
    window.saveCreditAuditHeaderConfig = saveCreditAuditHeaderConfig;

    function resetCreditAuditHeaderDefaults() {
      localStorage.removeItem('ca_custom_header_config');
      loadCreditAuditHeaderConfig();
      if (window._lastCreditAuditRawRows && window._lastCreditAuditRawRows.length > 0) {
        processCreditAuditRows(window._lastCreditAuditRawRows);
      }
    }
    window.resetCreditAuditHeaderDefaults = resetCreditAuditHeaderDefaults;

    // 엑셀 열 매칭: 띄어쓰기 무시, 대소문자 무시, 정규화
    function findColumnKey(availableKeys, patternString) {
      if (!patternString || !availableKeys || availableKeys.length === 0) return null;
      const targets = patternString.split(',')
        .map(s => s.trim().replace(/\s+/g, '').toLowerCase())
        .filter(Boolean);

      const cleanKeys = availableKeys.map(k => ({
        original: k,
        clean: String(k || '').trim().replace(/\s+/g, '').toLowerCase()
      }));

      // 1) 완전 일치
      for (const t of targets) {
        const hit = cleanKeys.find(k => k.clean === t);
        if (hit) return hit.original;
      }
      // 2) 포함 관계
      for (const t of targets) {
        const hit = cleanKeys.find(k => k.clean.includes(t) || t.includes(k.clean));
        if (hit) return hit.original;
      }
      return null;
    }

    // 파싱된 행 데이터를 집계 처리하는 공통 함수
    function processCreditAuditRows(rawRows) {
      if (!rawRows || rawRows.length === 0) return;
      window._lastCreditAuditRawRows = rawRows;

      const getVal = (id, def) => (document.getElementById(id)?.value || def).trim();
      const colNamePattern = getVal('caColName', DEFAULT_CA_HEADER_CONFIG.name);
      const colGradePattern = getVal('caColGrade', DEFAULT_CA_HEADER_CONFIG.grade);
      const colSemPattern = getVal('caColSemester', DEFAULT_CA_HEADER_CONFIG.semester);
      const colCreditPattern = getVal('caColCredit', DEFAULT_CA_HEADER_CONFIG.credit);
      const colClassPattern = getVal('caColClass', DEFAULT_CA_HEADER_CONFIG.class);
      const colNumPattern = getVal('caColNumber', DEFAULT_CA_HEADER_CONFIG.number);

      const keys = Object.keys(rawRows[0] || {});
      const nameKey = findColumnKey(keys, colNamePattern) || keys.find(k => /이름|성명|학생명/i.test(k));
      const gradeKey = findColumnKey(keys, colGradePattern) || keys.find(k => /학년/i.test(k));
      const semKey = findColumnKey(keys, colSemPattern) || keys.find(k => /학기/i.test(k));
      const creditKey = findColumnKey(keys, colCreditPattern) || keys.find(k => /단위|학점|시수/i.test(k));
      const classKey = findColumnKey(keys, colClassPattern) || keys.find(k => /반|학급/i.test(k));
      const numKey = findColumnKey(keys, colNumPattern) || keys.find(k => /번호/i.test(k));

      const studentMap = new Map();

      rawRows.forEach((row, idx) => {
        const name = String((nameKey ? row[nameKey] : '') || row['이름'] || row['성명'] || '').trim();
        if (!name) return;

        const classNum = String((classKey ? row[classKey] : '') || '1').replace(/[^0-9]/g, '') || '1';
        const studentNum = String((numKey ? row[numKey] : '') || (idx + 1)).replace(/[^0-9]/g, '') || String(idx + 1);
        const key = `${name}_${classNum}_${studentNum}`;

        if (!studentMap.has(key)) {
          studentMap.set(key, {
            id: 'ca_std_' + idx,
            classNum: classNum,
            studentNum: studentNum,
            studentIdStr: `${classNum}-${studentNum}`,
            name: name,
            credits: { '1-1': 0, '1-2': 0, '2-1': 0, '2-2': 0, '3-1': 0, '3-2': 0 }
          });
        }

        const st = studentMap.get(key);
        let g = String((gradeKey ? row[gradeKey] : '') || '1').replace(/[^1-3]/g, '') || '1';
        let s = String((semKey ? row[semKey] : '') || '1').replace(/[^1-2]/g, '') || '1';
        let cr = parseFloat((creditKey ? row[creditKey] : '') || 4) || 4;

        const semKeyStr = `${g}-${s}`;
        if (st.credits[semKeyStr] !== undefined) {
          st.credits[semKeyStr] += cr;
        }
      });

      window._creditAuditStudents = Array.from(studentMap.values());
      if (targetGrade && targetGrade !== 'all') {
        window._creditAuditGradeFilter = targetGrade;
      }
      renderCreditAuditTable();
      saveCreditAuditStateToMulti();

      const gLabel = targetGrade === '2학년' ? '2학년' : (targetGrade === '3학년' ? '3학년' : '2·3학년 전체');
      if (typeof showToast === 'function') {
        showToast(`✅ [${gLabel}] 교과학습발달상황 기반 이수학점 점검이 완료되었습니다. (학생 ${studentMap.size}명)`);
      } else {
        alert(`✅ [${gLabel}] 교과학습발달상황 기반 이수학점 점검이 완료되었습니다. (학생 ${studentMap.size}명)`);
      }
    }
    window.processCreditAuditRows = processCreditAuditRows;

    // 1-1. 접기/펼치기 토글 함수
    function toggleCreditAuditSection(section) {
      if (section === 'creditSettings') {
        const body = document.getElementById('caCreditSettingsBody');
        const txt = document.getElementById('txtToggleCreditSettings');
        if (!body) return;
        const isHidden = body.classList.contains('hidden');
        if (isHidden) {
          body.classList.remove('hidden');
          if (txt) txt.textContent = '설정 접기 ▲';
        } else {
          body.classList.add('hidden');
          if (txt) txt.textContent = '설정 펼치기 ▾';
        }
      } else if (section === 'headerSettings') {
        const body = document.getElementById('caHeaderSettingsBody');
        const txt = document.getElementById('txtToggleHeaderSettings');
        if (!body) return;
        const isHidden = body.classList.contains('hidden');
        if (isHidden) {
          body.classList.remove('hidden');
          if (txt) txt.textContent = '설정 접기 ▲';
        } else {
          body.classList.add('hidden');
          if (txt) txt.textContent = '설정 펼치기 ▾';
        }
      }
    }
    window.toggleCreditAuditSection = toggleCreditAuditSection;

    // 학생 데이터 리스트 병합 (반/번호/이름 기준 과목 및 학점 누적 합산)
    function mergeCreditAuditStudentLists(existingList, newList) {
      const map = new Map();

      existingList.forEach(st => {
        map.set(st.key, JSON.parse(JSON.stringify(st)));
      });

      newList.forEach(st => {
        if (map.has(st.key)) {
          const cur = map.get(st.key);
          ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2'].forEach(sem => {
            cur.credits[sem] = (cur.credits[sem] || 0) + (st.credits[sem] || 0);
          });
          cur.subjects = (cur.subjects || []).concat(st.subjects || []);
        } else {
          map.set(st.key, JSON.parse(JSON.stringify(st)));
        }
      });

      const merged = Array.from(map.values());
      merged.sort((a, b) => {
        const cA = parseInt(String(a.classNum).replace(/[^0-9]/g, ''), 10) || 0;
        const cB = parseInt(String(b.classNum).replace(/[^0-9]/g, ''), 10) || 0;
        if (cA !== cB) return cA - cB;
        const nA = parseInt(String(a.studentNum).replace(/[^0-9]/g, ''), 10) || 0;
        const nB = parseInt(String(b.studentNum).replace(/[^0-9]/g, ''), 10) || 0;
        return nA - nB;
      });

      return merged;
    }

    // 복수 엑셀 파일 비동기 읽기 및 일괄 병합 처리
    async function handleCreditAuditMultipleFiles(files) {
      if (!files || files.length === 0) return;
      const fileArr = Array.from(files);

      const cfg = (typeof getCreditAuditHeaderConfigObject === 'function')
        ? getCreditAuditHeaderConfigObject()
        : {
            name: document.getElementById('caColName')?.value,
            grade: document.getElementById('caColGrade')?.value,
            semester: document.getElementById('caColSemester')?.value,
            credit: document.getElementById('caColCredit')?.value,
            class: document.getElementById('caColClass')?.value,
            number: document.getElementById('caColNumber')?.value,
            subject: document.getElementById('caColSubject')?.value
          };

      let combinedStudents = [];
      const fileNames = [];

      for (let i = 0; i < fileArr.length; i++) {
        const file = fileArr[i];
        fileNames.push(file.name);
        try {
          const buffer = await file.arrayBuffer();
          const data = new Uint8Array(buffer);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          const raw2D = XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: '' });

          if (raw2D && raw2D.length > 0) {
            const parsed = parseSmartCreditAudit2D(raw2D, cfg);
            combinedStudents = mergeCreditAuditStudentLists(combinedStudents, parsed);
          }
        } catch (err) {
          console.warn('File read error:', file.name, err);
        }
      }

      window._creditAuditStudents = combinedStudents;
      renderCreditAuditTable();

      const fileInfo = document.getElementById('creditAuditFileInfo');
      const fileNameSpan = document.getElementById('creditAuditFileName');
      if (fileInfo && fileNameSpan) {
        const namesSummary = fileNames.length === 1 
          ? fileNames[0] 
          : `총 ${fileNames.length}개 파일 (${fileNames[0]} 외 ${fileNames.length - 1}개)`;
        fileNameSpan.textContent = `📄 로드된 파일: ${namesSummary} (총 ${combinedStudents.length}명 추출)`;
        fileInfo.classList.remove('hidden');
      }
      saveCreditAuditStateToMulti();

      alert(`🎉 총 ${fileNames.length}개 엑셀 파일에서 총 ${combinedStudents.length}명의 학기별 이수 학점을 성공적으로 병합·분석했습니다!`);
    }
    window.handleCreditAuditMultipleFiles = handleCreditAuditMultipleFiles;
    window.handleCreditAuditFileUpload = function(file) {
      if (file) handleCreditAuditMultipleFiles([file]);
    };

        // 2-0. 학기별 이수학점 점검 드래그 앤 드롭 영역 이벤트 초기화
    function initCreditAuditDropZone() {
      const zone = document.getElementById('creditAuditDropZone');
      const input = document.getElementById('creditAuditFileInput');
      if (!zone || zone._dndBound) return;
      zone._dndBound = true;

      ['dragenter', 'dragover'].forEach(name => {
        zone.addEventListener(name, (e) => {
          e.preventDefault();
          e.stopPropagation();
          zone.classList.add('border-indigo-600', 'bg-indigo-100/70', 'ring-4', 'ring-indigo-200');
        });
      });

      ['dragleave', 'drop'].forEach(name => {
        zone.addEventListener(name, (e) => {
          e.preventDefault();
          e.stopPropagation();
          zone.classList.remove('border-indigo-600', 'bg-indigo-100/70', 'ring-4', 'ring-indigo-200');
        });
      });

      zone.addEventListener('drop', (e) => {
        e.preventDefault();
        e.stopPropagation();
        if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          window.handleCreditAuditMultipleFiles(e.dataTransfer.files);
        }
      });

      if (input && !input._changeBound) {
        input._changeBound = true;
        input.addEventListener('change', (e) => {
          if (e.target.files && e.target.files[0]) {
            window.handleCreditAuditFileUpload(e.target.files[0]);
            e.target.value = '';
          }
        });
      }
    }
    window.initCreditAuditDropZone = initCreditAuditDropZone;

    // 2. 별도 교과학습발달상황 엑셀 파일 직접 업로드 처리 (NEIS 실제 양식 완벽 파서)
    function parseSmartCreditAudit2D(sheetRows, headerConfig = {}) {
      const norm = s => String(s || '').trim().replace(/\s+/g, '').toLowerCase();

      const cfg = {
        name: (headerConfig.name || '성명, 이름, 학생명').split(',').map(norm).filter(Boolean),
        grade: (headerConfig.grade || '학년').split(',').map(norm).filter(Boolean),
        semester: (headerConfig.semester || '학기').split(',').map(norm).filter(Boolean),
        credit: (headerConfig.credit || '학점, 단위수, 단위, 시수, 이수학점, 이수단위').split(',').map(norm).filter(Boolean),
        class: (headerConfig.class || '반, 학급').split(',').map(norm).filter(Boolean),
        number: (headerConfig.number || '번호').split(',').map(norm).filter(Boolean),
        subject: (headerConfig.subject || '과목명, 과목, 교과목').split(',').map(norm).filter(Boolean)
      };

      const matchesAny = (cellVal, targetList) => {
        const c = norm(cellVal);
        if (!c) return 0;
        if (targetList.includes(c)) return 2;
        if (targetList.some(t => c.includes(t) || t.includes(c))) return 1;
        return 0;
      };

      let colMap = null;
      let currentClass = '1';
      let currentGradeContext = '1';
      let currentStudent = null;
      let currentGrade = '1';
      let currentSemester = '1';

      const students = [];

      for (let r = 0; r < sheetRows.length; r++) {
        const row = sheetRows[r];
        if (!row || !Array.isArray(row)) continue;
        const rowJoined = row.join(' ');
        const cleanRowStr = norm(rowJoined);

        // 1) 반/학년 헤더 감지 (예: '1학년 1반', '제 1 학년 2 반', '1-2반')
        const classMatch = rowJoined.match(/(\d+)\s*학년\s*(\d+)\s*반/i) || rowJoined.match(/(\d+)\s*-\s*(\d+)\s*반?/);
        if (classMatch) {
          currentGradeContext = classMatch[1];
          currentClass = classMatch[2];
        }

        // 2) 헤더 행인지 판별
        let headerHits = 0;
        const tempMap = {};
        const bestScores = {};

        row.forEach((cell, cIdx) => {
          const c = norm(cell);
          if (!c) return;

          const testCol = (key, list) => {
            const score = matchesAny(c, list);
            if (score > 0 && (!bestScores[key] || score > bestScores[key])) {
              if (key === 'subject' && (c === '교과' || c.startsWith('교과('))) return;
              bestScores[key] = score;
              tempMap[key] = cIdx;
            }
          };

          testCol('number', cfg.number);
          testCol('name', cfg.name);
          testCol('grade', cfg.grade);
          testCol('semester', cfg.semester);
          testCol('subject', cfg.subject);
          testCol('credit', cfg.credit);
          testCol('class', cfg.class);
        });

        if (tempMap.credit !== undefined && tempMap.subject !== undefined) {
          colMap = tempMap;
          continue;
        }

        if (!colMap) continue;

        // 3) 합계 행, 페이지 구분선 스킵
        if (cleanRowStr.includes('합계') || cleanRowStr.includes('총점')) continue;
        const filledCells = row.filter(c => String(c).trim() !== '');
        if (filledCells.length <= 3 && /^\d+\s*\/\s*\d+$/.test(cleanRowStr.replace(/[^0-9\/]/g, ''))) continue;

        const getCell = (colIdx) => (colIdx !== undefined && row[colIdx] !== undefined) ? String(row[colIdx]).trim() : '';

        const cellNum = getCell(colMap.number);
        const cellName = getCell(colMap.name);
        const cellGrade = getCell(colMap.grade);
        const cellSem = getCell(colMap.semester);
        const cellSubj = getCell(colMap.subject);
        const cellCredit = getCell(colMap.credit);
        const cellClass = getCell(colMap.class);

        if (cellClass) {
          const clParsed = cellClass.replace(/[^0-9]/g, '');
          if (clParsed) currentClass = clParsed;
        }

        // 4) 학생 감지: 번호 열에 숫자가 있거나, 성명 열에 유효 텍스트가 있는 경우
        const parsedNum = cellNum.replace(/[^0-9]/g, '');
        const hasNum = parsedNum !== '' && !isNaN(parseInt(parsedNum, 10));
        const hasName = cellName !== '' && !cellName.includes('성명') && !cellName.includes('이름');

        if (hasNum || hasName) {
          const stdNum = hasNum ? parsedNum : (currentStudent ? String(parseInt(currentStudent.studentNum, 10) + 1) : '1');
          const stdName = hasName ? cellName : `${currentClass}반 ${stdNum}번`;
          const key = `${currentClass}_${stdNum}_${stdName}`;

          currentStudent = students.find(s => s.key === key);
          if (!currentStudent) {
            currentStudent = {
              id: 'ca_std_' + (students.length + 1),
              key: key,
              classNum: currentClass,
              studentNum: stdNum,
              studentIdStr: `${currentClass}-${stdNum.padStart(2, '0')}`,
              name: stdName,
              credits: { '1-1': 0, '1-2': 0, '2-1': 0, '2-2': 0, '3-1': 0, '3-2': 0 },
              subjects: []
            };
            students.push(currentStudent);
          }
        }

        // 학년/학기 fill-down
        if (cellGrade) {
          const gParsed = cellGrade.replace(/[^1-3]/g, '');
          if (gParsed) currentGrade = gParsed;
        } else if (!currentGrade) {
          currentGrade = currentGradeContext;
        }

        if (cellSem) {
          if (/2\s*학기|(?:^|[^\d])2(?:$|[^\d])/.test(cellSem)) currentSemester = '2';
          else if (/1\s*학기|(?:^|[^\d])1(?:$|[^\d])/.test(cellSem)) currentSemester = '1';
        }

        // 5) 과목 및 학점 처리
        const creditVal = parseFloat(cellCredit);
        const isValidSubject = cellSubj && !cellSubj.includes('합계') && !cellSubj.includes('과목');

        if (currentStudent && isValidSubject && !isNaN(creditVal) && creditVal > 0) {
          const semKey = `${currentGrade}-${currentSemester}`;
          if (currentStudent.credits[semKey] !== undefined) {
            currentStudent.credits[semKey] += creditVal;
          }
          currentStudent.subjects.push({
            sem: semKey,
            subject: cellSubj,
            credit: creditVal
          });
        }
      }

      return students;
    }

    function handleCreditAuditFileUpload(file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = function(e) {
        try {
          const data = new Uint8Array(e.target.result);
          const workbook = XLSX.read(data, { type: 'array' });
          const firstSheet = workbook.Sheets[workbook.SheetNames[0]];
          
          // 2차원 배열로 완벽하게 추출하여 NEIS 복합 양식 파싱 지원
          const raw2D = XLSX.utils.sheet_to_json(firstSheet, { header: 1, defval: '' });
          if (!raw2D || raw2D.length === 0) {
            alert('엑셀 파일에 유효한 데이터가 없습니다.');
            return;
          }

          window._lastCreditAuditRaw2D = raw2D;
          const cfg = (typeof getCreditAuditHeaderConfigObject === 'function') 
            ? getCreditAuditHeaderConfigObject() 
            : {
                name: document.getElementById('caColName')?.value,
                grade: document.getElementById('caColGrade')?.value,
                semester: document.getElementById('caColSemester')?.value,
                credit: document.getElementById('caColCredit')?.value,
                class: document.getElementById('caColClass')?.value,
                number: document.getElementById('caColNumber')?.value,
                subject: document.getElementById('caColSubject')?.value
              };

          const parsedStudents = parseSmartCreditAudit2D(raw2D, cfg);
          if (parsedStudents.length === 0) {
            // 폴백: 일반 단순 표 형식 시도
            const flatRows = XLSX.utils.sheet_to_json(firstSheet, { defval: '' });
            if (flatRows && flatRows.length > 0 && typeof processCreditAuditRows === 'function') {
              processCreditAuditRows(flatRows);
            }
          } else {
            window._creditAuditStudents = parsedStudents;
            renderCreditAuditTable();
          }

          const fileInfo = document.getElementById('creditAuditFileInfo');
          const fileName = document.getElementById('creditAuditFileName');
          if (fileInfo && fileName) {
            fileName.textContent = `📄 로드된 파일: ${file.name} (총 ${(window._creditAuditStudents || []).length}명 추출)`;
            fileInfo.classList.remove('hidden');
          }

          alert(`🎉 [${file.name}] 파일에서 총 ${(window._creditAuditStudents || []).length}명의 학기별 이수 학점을 분석했습니다!`);
        } catch (err) {
          console.error(err);
          alert('엑셀 분석 중 오류가 발생했습니다: ' + err.message);
        }
      };
      reader.readAsArrayBuffer(file);
    }
    window.handleCreditAuditFileUpload = handleCreditAuditFileUpload;

    function clearCreditAuditFile() {
      const fileInput = document.getElementById('creditAuditFileInput');
      const fileInfo = document.getElementById('creditAuditFileInfo');
      if (fileInput) fileInput.value = '';
      if (fileInfo) fileInfo.classList.add('hidden');
      runCreditAuditFromCurrentSystem();
    }
    window.clearCreditAuditFile = clearCreditAuditFile;

    function setCreditAuditFilter(filter) {
      window._creditAuditFilter = filter;
      ['all', 'any-fail', '1-1', '1-2', '2-1', '2-2', '3-1', '3-2'].forEach(k => {
        const btn = document.getElementById('caFilterBtn-' + k);
        if (!btn) return;
        if (k === filter) {
          btn.className = 'px-2.5 py-1 rounded-lg font-black bg-indigo-600 text-white shadow-2xs transition';
        } else {
          btn.className = k === 'any-fail' 
            ? 'px-2.5 py-1 rounded-lg font-black bg-white hover:bg-rose-50 text-rose-700 border border-rose-200 transition'
            : 'px-2.5 py-1 rounded-lg font-bold bg-white hover:bg-slate-100 text-slate-700 border border-slate-200 transition';
        }
      });
      renderCreditAuditTable();
    }
    window.setCreditAuditFilter = setCreditAuditFilter;

    window._creditAuditGradeFilter = 'all';

    function setCreditAuditGradeFilter(grade) {
      window._creditAuditGradeFilter = grade;
      renderCreditAuditTable();
    }
    window.setCreditAuditGradeFilter = setCreditAuditGradeFilter;

    // 학년별 이수 도래 학기 판별 (2학년: 1-1, 1-2(현재 2학기 학생편성현황) / 3학년: 1-1, 1-2, 2-1, 2-2(현재 2학기 학생편성현황))
    function isApplicableCreditSemester(st, semKey) {
      const g = st.grade || '2학년';
      if (g === '2학년') {
        return semKey === '1-1' || semKey === '1-2';
      } else {
        return semKey === '1-1' || semKey === '1-2' || semKey === '2-1' || semKey === '2-2';
      }
    }
    window.isApplicableCreditSemester = isApplicableCreditSemester;

    function renderCreditAuditTable() {
      const allList = window._creditAuditStudents || [];
      const tbody = document.getElementById('caResultsTableBody');
      const emptyState = document.getElementById('caResultsEmptyState');
      const searchVal = (document.getElementById('caSearchInput')?.value || '').trim().toLowerCase();
      const req = getCreditAuditRequired();
      const gradeFilter = window._creditAuditGradeFilter || 'all';

      // 학년별 통계 뱃지 및 버튼 스타일 갱신
      const g2Count = allList.filter(st => st.grade === '2학년').length;
      const g3Count = allList.filter(st => st.grade === '3학년').length;

      const gBtnAll = document.getElementById('caGradeFilterBtn-all');
      const gBtn2 = document.getElementById('caGradeFilterBtn-2');
      const gBtn3 = document.getElementById('caGradeFilterBtn-3');
      const gCntAll = document.getElementById('caGradeCnt-all');
      const gCnt2 = document.getElementById('caGradeCnt-2');
      const gCnt3 = document.getElementById('caGradeCnt-3');

      if (gCntAll) gCntAll.textContent = `(${allList.length})`;
      if (gCnt2) gCnt2.textContent = `(${g2Count})`;
      if (gCnt3) gCnt3.textContent = `(${g3Count})`;

      const activeGClass = 'px-2.5 py-1 rounded-md text-xs font-black bg-indigo-600 text-white transition shadow-2xs';
      const inactiveGClass = 'px-2.5 py-1 rounded-md text-xs font-bold text-slate-700 hover:bg-slate-100 transition';

      if (gBtnAll) gBtnAll.className = gradeFilter === 'all' ? activeGClass : inactiveGClass;
      if (gBtn2) gBtn2.className = gradeFilter === '2학년' ? activeGClass : inactiveGClass;
      if (gBtn3) gBtn3.className = gradeFilter === '3학년' ? activeGClass : inactiveGClass;

      // 학년 필터링 적용
      let list = allList;
      if (gradeFilter !== 'all') {
        list = allList.filter(st => st.grade === gradeFilter);
      }

      let passCount = 0;
      let failCount = 0;
      const failCountBySem = { '1-1': 0, '1-2': 0, '2-1': 0, '2-2': 0, '3-1': 0, '3-2': 0 };

      list.forEach(st => {
        let isPass = true;
        let evaluatedAny = false;
        ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2'].forEach(k => {
          if (!isApplicableCreditSemester(st, k)) return;
          evaluatedAny = true;
          if ((st.credits[k] || 0) < req[k]) {
            isPass = false;
            failCountBySem[k]++;
          }
        });
        if (evaluatedAny && isPass) passCount++;
        else if (evaluatedAny && !isPass) failCount++;
        else passCount++;
      });

      const statTotal = document.getElementById('caStatTotalStudents');
      const statPass = document.getElementById('caStatPassStudents');
      const statFail = document.getElementById('caStatFailStudents');
      if (statTotal) statTotal.textContent = `${list.length}명`;
      if (statPass) statPass.textContent = `${passCount}명`;
      if (statFail) statFail.textContent = `${failCount}명`;

      const cntAll = document.getElementById('caCnt-all');
      const cntFail = document.getElementById('caCnt-any-fail');
      if (cntAll) cntAll.textContent = list.length;
      if (cntFail) cntFail.textContent = failCount;

      ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2'].forEach(k => {
        const el = document.getElementById('caCnt-' + k);
        if (el) el.textContent = failCountBySem[k];
      });

      const filtered = list.filter(st => {
        if (searchVal) {
          const matchName = st.name.toLowerCase().includes(searchVal);
          const matchNum = String(st.studentIdStr || '').includes(searchVal);
          if (!matchName && !matchNum) return false;
        }

        const filter = window._creditAuditFilter || 'all';
        if (filter === 'all') return true;
        if (filter === 'any-fail') {
          return ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2'].some(k => isApplicableCreditSemester(st, k) && (st.credits[k] || 0) < req[k]);
        }
        return isApplicableCreditSemester(st, filter) && (st.credits[filter] || 0) < req[filter];
      }).sort((a, b) => {
        const gA = parseInt(String(a.grade || '99').replace(/[^0-9]/g, ''), 10) || 99;
        const gB = parseInt(String(b.grade || '99').replace(/[^0-9]/g, ''), 10) || 99;
        if (gA !== gB) return gA - gB;
        const cA = parseInt(String(a.classNum || '0').replace(/[^0-9]/g, ''), 10) || 0;
        const cB = parseInt(String(b.classNum || '0').replace(/[^0-9]/g, ''), 10) || 0;
        if (cA !== cB) return cA - cB;
        const nA = parseInt(String(a.studentNum || '0').replace(/[^0-9]/g, ''), 10) || 0;
        const nB = parseInt(String(b.studentNum || '0').replace(/[^0-9]/g, ''), 10) || 0;
        if (nA !== nB) return nA - nB;
        return String(a.name || '').localeCompare(String(b.name || ''), 'ko');
      });

      const countBadge = document.getElementById('caResultCountBadge');
      const gradeLabelStr = gradeFilter === 'all' ? '전체 학년' : gradeFilter;
      if (countBadge) countBadge.textContent = `${gradeLabelStr} 총 ${filtered.length}명 표시`;

      if (!tbody) return;

      if (filtered.length === 0) {
        tbody.innerHTML = '';
        if (emptyState) emptyState.classList.remove('hidden');
        if (typeof renderTransferCategorySummaryTable === 'function') renderTransferCategorySummaryTable([]);
        return;
      }

      if (emptyState) emptyState.classList.add('hidden');

      tbody.innerHTML = filtered.map(st => {
        let totalCr = 0;
        let failSems = [];

        const tdSems = ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2'].map(k => {
          const isApp = isApplicableCreditSemester(st, k);
          if (!isApp) {
            return `
              <td class="p-2 text-center border-r border-slate-200 bg-slate-50/50 text-slate-400 font-medium select-none" title="미도래 학기 (평가 제외)">
                <span>-</span>
              </td>
            `;
          }

          const cr = st.credits[k] || 0;
          totalCr += cr;
          const isMet = cr >= req[k];
          if (!isMet) failSems.push(k);

          const diff = cr - req[k];
          const diffStr = diff < 0 ? `(${diff})` : '';

          return `
            <td class="p-2 text-center border-r border-slate-200 ${isMet ? '' : 'bg-rose-50 text-rose-700 font-black'}">
              <span class="font-bold">${cr}</span>
              ${diffStr ? `<span class="text-[10px] ml-0.5 font-extrabold text-rose-600">${diffStr}</span>` : ''}
            </td>
          `;
        }).join('');

        const isAllPass = failSems.length === 0;

        return `
          <tr class="hover:bg-slate-50 transition-colors">
            <td class="p-2 text-center font-bold border-r border-slate-200 whitespace-nowrap">
              <span class="px-1.5 py-0.5 rounded text-[10px] font-black ${st.grade === '2학년' ? 'bg-sky-100 text-sky-800 border border-sky-300' : 'bg-purple-100 text-purple-800 border border-purple-300'}">
                ${st.grade || '2학년'}
              </span>
            </td>
            <td class="p-2 text-center font-bold text-slate-700 border-r border-slate-200 whitespace-nowrap">${st.studentIdStr}</td>
            <td class="p-2 text-center font-black text-slate-900 border-r border-slate-200 whitespace-nowrap">${st.name}</td>
            ${tdSems}
            <td class="p-2 text-center font-black text-indigo-700 bg-slate-50 border-r border-slate-200 whitespace-nowrap">${totalCr}학점</td>
            <td class="p-2 text-center whitespace-nowrap">
              ${isAllPass 
                ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">✅ 충족</span>'
                : `<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-100 text-rose-800 border border-rose-200">🚨 ${failSems.length}개 미충족</span>`
              }
            </td>
          </tr>
        `;
      }).join('');

      if (typeof renderTransferCategorySummaryTable === 'function') {
        renderTransferCategorySummaryTable(filtered);
      }
    }
    window.renderCreditAuditTable = renderCreditAuditTable;

    function exportCreditAuditExcel() {
      const list = window._creditAuditStudents || [];
      if (list.length === 0) {
        alert('내보낼 분석 데이터가 없습니다.');
        return;
      }
      const req = getCreditAuditRequired();

      const rows = [
        ['상지대관령고등학교 학기별 이수학점 점검 결과표'],
        [`기준 학점: 1-1(${req['1-1']}), 1-2(${req['1-2']}), 2-1(${req['2-1']}), 2-2(${req['2-2']}), 3-1(${req['3-1']}), 3-2(${req['3-2']}) | 출력일시: ${new Date().toLocaleString()}`],
        [],
        ['학년', '학번/번호', '학생명', '1학년 1학기', '1학년 2학기', '2학년 1학기', '2학년 2학기', '3학년 1학기', '3학년 2학기', '누적 총학점', '최종 판정', '미충족 학기']
      ];

      list.forEach(st => {
        let totalCr = 0;
        let failSems = [];
        const semValues = ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2'].map(k => {
          if (!isApplicableCreditSemester(st, k)) {
            return '-';
          }
          const cr = st.credits[k] || 0;
          totalCr += cr;
          if (cr < req[k]) failSems.push(`${k}(${cr - req[k]})`);
          return cr;
        });

        rows.push([
          st.grade || '2학년',
          st.studentIdStr,
          st.name,
          semValues[0],
          semValues[1],
          semValues[2],
          semValues[3],
          semValues[4],
          semValues[5],
          totalCr,
          failSems.length === 0 ? '충족' : '미충족',
          failSems.join(', ') || '-'
        ]);
      });

      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, '학기별_이수학점_점검표');

      // 2번째 시트: 전입생 기준 교과군별 이수 학점 및 수강 과목 목록
      if (typeof buildTransferCategoryExcelSheet === 'function') {
        const wsCat = buildTransferCategoryExcelSheet(list);
        if (wsCat) {
          XLSX.utils.book_append_sheet(wb, wsCat, '교과군별_이수학점_과목목록');
        }
      }

      const fileName = `상지대관령고_학기별_이수학점_점검표_${new Date().toISOString().slice(0, 10)}.xlsx`;
      XLSX.writeFile(wb, fileName);
    }
    window.exportCreditAuditExcel = exportCreditAuditExcel;

    // =========================================================================
    // 각 업로드 영역 엑셀 양식(템플릿) 다운로드 함수 모음
    // =========================================================================

    // 1. 사전 데이터 등록 양식 다운로드 (1학기 또는 2학기)
    function downloadPriorDataTemplate(semester = 1) {
      const rows = [
        ['학년', '학기', '반', '번호', '성명', '과목명', '단위수', '이수구분'],
        ['2학년', `${semester}학기`, '1', '1', '홍길동', '문학', 4, '지정'],
        ['2학년', `${semester}학기`, '1', '1', '홍길동', '수학Ⅰ', 4, '지정'],
        ['2학년', `${semester}학기`, '1', '1', '홍길동', '물리학Ⅰ', 3, '선택'],
        ['2학년', `${semester}학기`, '1', '1', '홍길동', '일본어Ⅰ', 3, '선택'],
        ['2학년', `${semester}학기`, '1', '2', '김철수', '문학', 4, '지정'],
        ['2학년', `${semester}학기`, '1', '2', '김철수', '수학Ⅰ', 4, '지정'],
        ['2학년', `${semester}학기`, '1', '2', '김철수', '화학Ⅰ', 3, '선택'],
        ['2학년', `${semester}학기`, '1', '2', '김철수', '중국어Ⅰ', 3, '선택']
      ];
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, `${semester}학기_사전데이터_양식`);
      XLSX.writeFile(wb, `상지대관령고_${semester}학기_사전데이터_표준양식.xlsx`);
    }
    window.downloadPriorDataTemplate = downloadPriorDataTemplate;

    // 2. 학기별 이수학점 점검 (전입생용) 양식 다운로드
    function downloadCreditAuditTemplate() {
      const rows = [
        ['학생명', '반', '번호', '학년', '학기', '과목명', '단위수(학점)'],
        ['이전입', '1', '1', '1', '1', '국어', 4],
        ['이전입', '1', '1', '1', '1', '수학', 4],
        ['이전입', '1', '1', '1', '1', '영어', 4],
        ['이전입', '1', '1', '1', '1', '한국사', 3],
        ['이전입', '1', '1', '1', '1', '통합사회', 4],
        ['이전입', '1', '1', '1', '1', '통합과학', 4],
        ['이전입', '1', '1', '1', '1', '과학탐구실험', 1],
        ['이전입', '1', '1', '1', '1', '체육', 2],
        ['이전입', '1', '1', '1', '1', '음악', 3],
        ['이전입', '1', '1', '1', '2', '국어', 4],
        ['이전입', '1', '1', '1', '2', '수학', 4],
        ['이전입', '1', '1', '1', '2', '영어', 4],
        ['이전입', '1', '1', '1', '2', '한국사', 3],
        ['이전입', '1', '1', '1', '2', '통합사회', 4],
        ['이전입', '1', '1', '1', '2', '통합과학', 4],
        ['이전입', '1', '1', '1', '2', '과학탐구실험', 1],
        ['이전입', '1', '1', '1', '2', '체육', 2],
        ['이전입', '1', '1', '1', '2', '미술', 3]
      ];
      const wb = XLSX.utils.book_new();
      const ws = XLSX.utils.aoa_to_sheet(rows);
      XLSX.utils.book_append_sheet(wb, ws, '교과학습_이수학점_양식');
      XLSX.writeFile(wb, '상지대관령고_교과학습발달상황_이수학점_표준양식.xlsx');
    }
    window.downloadCreditAuditTemplate = downloadCreditAuditTemplate;

    // =========================================================================
    // [전입생 전용] 학기별 이수학점 점검 내 독립 교과군 설정 & 이수 학점/목록 정리
    // (앞의 3단계 '교과군 선택 조건 검증' 설정과 완전히 분리되어 독립 동작함)
    // =========================================================================

    window._tcmActiveCategoryId = null;
    window._tcmSubjectFilters = {
      source: 'all',
      catStatus: 'unmapped',
      search: ''
    };
    window._tcmHighlightedSubject = null;

    function isCombinedKorEngMathCategory(name) {
      const n = String(name || '').replace(/\s+/g, '');
      if (!n) return false;
      const hasKor = /국/.test(n);
      const hasEng = /영/.test(n);
      const hasMath = /수/.test(n);
      if ((hasKor && hasEng) || (hasKor && hasMath) || (hasEng && hasMath) || n === '기초') {
        return true;
      }
      return false;
    }

    function normalizeTransferCategoryDisplayName(name) {
      const s = String(name || '').trim();
      if (s === '탐구 (사회)' || s === '탐구(사회)') return '사회';
      if (s === '탐구 (과학)' || s === '탐구(과학)') return '과학';
      return s;
    }

    function expandCategoryForTransfer(c) {
      const normName = normalizeTransferCategoryDisplayName(c.name);
      if (isCombinedKorEngMathExactName(normName)) {
        return [{
          id: c.id,
          name: '국어/수학/영어',
          color: c.color || 'purple',
          requiredCredits: Number(c.requiredCredits || 0)
        }];
      }
      if (isCombinedKorEngMathCategory(normName)) {
        const baseId = c.id || ('tcat_' + Date.now());
        return [
          { id: `${baseId}_kor`, name: '국어', color: 'blue', requiredCredits: 0 },
          { id: `${baseId}_eng`, name: '영어', color: 'indigo', requiredCredits: 0 },
          { id: `${baseId}_math`, name: '수학', color: 'cyan', requiredCredits: 0 }
        ];
      }
      return [{
        id: c.id,
        name: normName,
        color: c.color || 'blue',
        requiredCredits: Number(c.requiredCredits || 0)
      }];
    }

    function splitCombinedKorEngMathInTransferConfig(cfg) {
      if (!cfg || !Array.isArray(cfg.categories)) return false;
      let changed = false;
      const newCats = [];

      cfg.categories.forEach(c => {
        const renamed = normalizeTransferCategoryDisplayName(c.name);
        if (renamed !== c.name) {
          c.name = renamed;
          changed = true;
        }
        if (!isCombinedKorEngMathExactName(c.name) && isCombinedKorEngMathCategory(c.name)) {
          changed = true;
          const expanded = expandCategoryForTransfer(c);
          const korCat = expanded[0];
          const engCat = expanded[1];
          const mathCat = expanded[2];

          [korCat, engCat, mathCat].forEach(ec => {
            if (!newCats.some(nc => nc.name === ec.name)) {
              newCats.push(ec);
            }
          });

          // 기존에 합쳐진 ID로 배정되어 있던 과목들을 국/영/수 키워드로 자동 분배
          const mappings = cfg.mappings || {};
          Object.keys(mappings).forEach(subjKey => {
            if (mappings[subjKey] === c.id) {
              if (/영어|영미/.test(subjKey)) mappings[subjKey] = engCat.id;
              else if (/수학|미적분|확률과통계|기하/.test(subjKey)) mappings[subjKey] = mathCat.id;
              else if (/국어|화법|작문|독서|언어와매체|문학|매체/.test(subjKey)) mappings[subjKey] = korCat.id;
              else delete mappings[subjKey];
            }
          });
        } else {
          if (!newCats.some(nc => nc.id === c.id)) {
            newCats.push(c);
          }
        }
      });

      if (changed) {
        cfg.categories = newCats;
        if (window._tcmActiveCategoryId && !newCats.some(c => c.id === window._tcmActiveCategoryId)) {
          window._tcmActiveCategoryId = newCats.length > 0 ? newCats[0].id : null;
        }
      }
      return changed;
    }

    function createDefaultTransferCategories() {
      const now = Date.now();
      return [
        { id: 'tcat_kor_' + now, name: '국어', color: 'blue', requiredCredits: 8 },
        { id: 'tcat_math_' + (now + 1), name: '수학', color: 'cyan', requiredCredits: 8 },
        { id: 'tcat_eng_' + (now + 2), name: '영어', color: 'indigo', requiredCredits: 8 },
        { id: 'tcat_kem_' + (now + 3), name: '국어/영어/수학', color: 'purple', requiredCredits: 81 },
        { id: 'tcat_hist1_' + (now + 4), name: '한국사1', color: 'rose', requiredCredits: 3 },
        { id: 'tcat_hist2_' + (now + 5), name: '한국사2', color: 'rose', requiredCredits: 3 },
        { id: 'tcat_soc_' + (now + 6), name: '사회', color: 'amber', requiredCredits: 6 },
        { id: 'tcat_sci_' + (now + 7), name: '과학', color: 'emerald', requiredCredits: 10 },
        { id: 'tcat_pe_' + (now + 8), name: '체육', color: 'teal', requiredCredits: 10 },
        { id: 'tcat_art_' + (now + 9), name: '예술', color: 'purple', requiredCredits: 10 },
        { id: 'tcat_life_' + (now + 10), name: '생활·교양·기술·가정·정보·제2외국어', color: 'cyan', requiredCredits: 16 }
      ];
    }

    function applyDefaultRulesToCategories(categories) {
      if (!Array.isArray(categories)) return [];
      const defaults = createDefaultStep3Categories();
      defaults.forEach(def => {
        const match = categories.find(c => {
          if (!c || !c.name) return false;
          if (isCombinedKorEngMathExactName(def.name) && isCombinedKorEngMathExactName(c.name)) return true;
          return normalizeTransferCategoryDisplayName(c.name) === def.name;
        });
        if (match) {
          match.name = def.name;
          match.color = def.color;
          match.targetGrade = def.targetGrade;
          match.targetSemester = def.targetSemester;
          match.ruleType = def.ruleType;
          match.minCredits = def.minCredits;
          match.maxCredits = def.maxCredits;
          match.minCount = def.minCount;
          match.maxCount = def.maxCount;
          match.exactCount = def.exactCount;
          match.exactCredits = def.exactCount || 0;
        } else {
          categories.push(JSON.parse(JSON.stringify(def)));
        }
      });
      return categories;
    }

    function resetTransferCategoriesToDefault(showAlert = false) {
      if (showAlert && !confirm('전입생 이수조건을 기본값(국어 8, 수학 8, 영어 8, 한국사1 3, 한국사2 3, 사회 6, 과학 10, 체육 10, 예술 10, 생활교양 등 16)으로 복원하시겠습니까?')) {
        return;
      }
      const cfg = getTransferAuditConfig();
      cfg.categories = createDefaultTransferCategories();
      cfg._initializedFromMain = true;
      cfg._defaultsV2Applied = true;
      saveTransferAuditConfig(cfg);
      if (typeof renderTcmModal === 'function') renderTcmModal();
      if (typeof renderTransferCategorySummaryTable === 'function') renderTransferCategorySummaryTable();
      if (showAlert) alert('✅ 전입생 이수조건 기본값이 복원되었습니다.');
    }
    window.resetTransferCategoriesToDefault = resetTransferCategoriesToDefault;

    function getTransferAuditConfig() {
      if (!MultiState.transferCreditAuditConfig || typeof MultiState.transferCreditAuditConfig !== 'object') {
        MultiState.transferCreditAuditConfig = {
          categories: [],
          mappings: {},
          explicitlyUnmapped: {}
        };
      }
      const cfg = MultiState.transferCreditAuditConfig;
      if (!Array.isArray(cfg.categories)) cfg.categories = [];
      if (!cfg.mappings || typeof cfg.mappings !== 'object') cfg.mappings = {};
      if (!cfg.explicitlyUnmapped || typeof cfg.explicitlyUnmapped !== 'object') cfg.explicitlyUnmapped = {};

      const defaultReqMap = {
        '국어': 8, '수학': 8, '영어': 8, '국어/영어/수학': 81, '국어/수학/영어': 81,
        '한국사1': 3, '한국사2': 3, '한국사': 6,
        '사회': 6, '과학': 10, '체육': 10, '예술': 10,
        '생활·교양·기술·가정·정보·제2외국어': 16
      };

      const existingReqMap = {};
      cfg.categories.forEach(c => {
        if (!c || !c.name) return;
        const n = normalizeTransferCategoryDisplayName(c.name);
        let val = Number(c.requiredCredits ?? defaultReqMap[n] ?? 0);
        if (isCombinedKorEngMathExactName(n) && !cfg._kemMax81Initialized && val === 0) {
          val = 81;
        }
        existingReqMap[n] = val;
      });
      cfg._kemMax81Initialized = true;

      // 교과군은 무조건 1단계에서 입력·설정한 값을 기준으로 동기화 (필수 학점은 전입생 탭 독립 유지)
      const mainData = (typeof getStep3Data === 'function') ? getStep3Data() : null;
      const mainCats = (mainData && Array.isArray(mainData.categories)) ? mainData.categories : [];

      if (mainCats.length > 0) {
        const syncedCats = [];
        mainCats.forEach(mc => {
          const mName = normalizeTransferCategoryDisplayName(mc.name);
          if (mName === '한국사') {
            ['한국사1', '한국사2'].forEach((hName, hIdx) => {
              syncedCats.push({
                id: `tcat_${mc.id}_h${hIdx + 1}`,
                name: hName,
                color: mc.color || 'rose',
                requiredCredits: (existingReqMap[hName] !== undefined) ? existingReqMap[hName] : defaultReqMap[hName]
              });
            });
          } else {
            syncedCats.push({
              id: mc.id,
              name: mName,
              color: mc.color || 'blue',
              requiredCredits: (existingReqMap[mName] !== undefined) ? existingReqMap[mName] : (defaultReqMap[mName] ?? 0)
            });
          }
        });
        const hasCombinedLife = syncedCats.some(c => isCombinedLifeLiberalExactName(c.name));
        const hasLifeSub = syncedCats.some(c => isLifeLiberalSubCategoryName(c.name));
        if (!hasCombinedLife && hasLifeSub) {
          const lifeName = '생활·교양·기술·가정·정보·제2외국어';
          syncedCats.push({
            id: 'tcat_life_combined',
            name: lifeName,
            color: 'cyan',
            requiredCredits: (existingReqMap[lifeName] !== undefined) ? existingReqMap[lifeName] : (defaultReqMap[lifeName] ?? 16)
          });
        }
        cfg.categories = syncedCats;
        cfg._initializedFromMain = true;
      } else if (cfg.categories.length === 0 && !cfg._initializedFromMain) {
        cfg.categories = createDefaultTransferCategories();
        cfg._initializedFromMain = true;
      }
      return cfg;
    }
    window.getTransferAuditConfig = getTransferAuditConfig;

    function saveTransferAuditConfig(cfg) {
      MultiState.transferCreditAuditConfig = cfg;
      if (typeof saveAllState === 'function') saveAllState();
    }

    function syncTransferCategoriesFromMain(showAlert = false) {
      const cfg = getTransferAuditConfig();
      const mainData = (typeof getStep3Data === 'function') ? getStep3Data() : null;
      const mainCats = (mainData && Array.isArray(mainData.categories)) ? mainData.categories : [];

      if (mainCats.length === 0) {
        if (showAlert) alert('앞의 [교과군 및 과목 배정 설정]에 등록된 교과군이 없습니다.');
        return;
      }

      let addedCount = 0;
      mainCats.forEach(rawMc => {
        expandCategoryForTransfer(rawMc).forEach(mc => {
          const existing = cfg.categories.find(c => c.id === mc.id || c.name === mc.name);
          if (existing) {
            existing.name = mc.name;
            existing.color = mc.color || existing.color || 'blue';
          } else {
            cfg.categories.push(mc);
            addedCount++;
          }
        });
      });

      cfg._initializedFromMain = true;
      saveTransferAuditConfig(cfg);
      if (!window._tcmActiveCategoryId && cfg.categories.length > 0) {
        window._tcmActiveCategoryId = cfg.categories[0].id;
      }
      renderTcmModal();
      renderTransferCategorySummaryTable();
      if (showAlert) {
        alert(`✅ 앞의 교과군 항목을 반영했습니다. (국어·영어·수학 분리 적용 / 신규 추가 ${addedCount}개, 총 ${cfg.categories.length}개 교과군)`);
      }
    }
    window.syncTransferCategoriesFromMain = syncTransferCategoriesFromMain;

    function getTransferSubjectPool() {
      const poolMap = new Map();
      const addSubj = (subjName, fromUploaded, fromCurr) => {
        const clean = String(subjName || '').trim();
        if (!clean) return;
        if (poolMap.has(clean)) {
          const item = poolMap.get(clean);
          if (fromUploaded) item.inUploaded = true;
          if (fromCurr) item.inCurriculum = true;
        } else {
          poolMap.set(clean, {
            subject: clean,
            inUploaded: !!fromUploaded,
            inCurriculum: !!fromCurr
          });
        }
      };

      // 1. 업로드된 학생 파일(window._creditAuditStudents)의 수강 과목 추출
      const stList = window._creditAuditStudents || [];
      stList.forEach(st => {
        if (Array.isArray(st.subjects)) {
          st.subjects.forEach(s => {
            if (s && s.subject) addSubj(s.subject, true, false);
          });
        }
      });

      // 2. 본교 교육과정 과목 추출
      if (typeof getAllCurriculumSubjectsForStep3 === 'function') {
        const currList = getAllCurriculumSubjectsForStep3() || [];
        currList.forEach(cs => {
          if (cs && cs.subject) addSubj(cs.subject, false, true);
        });
      }

      return Array.from(poolMap.values()).sort((a, b) => {
        if (a.inUploaded !== b.inUploaded) return a.inUploaded ? -1 : 1;
        return a.subject.localeCompare(b.subject, 'ko');
      });
    }

    function getTransferSubjectCategory(subject) {
      if (!subject) return null;
      const cfg = getTransferAuditConfig();
      const tCats = cfg.categories || [];
      if (tCats.length === 0) return null;

      // 0. 한국사1, 한국사2 개별 이수조건 항목이 등록되어 있는 경우 과목명 기준 우선 매칭
      const rawSubj = String(subject).trim();
      const cleanSubj = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(rawSubj) : rawSubj.replace(/[\(\[].*?[\)\]]/g, '').trim();
      const normSubj = (typeof normalizeSubject === 'function') ? normalizeSubject(cleanSubj) : cleanSubj.replace(/\s+/g, '');
      const exactNameCat = tCats.find(tc => {
        const tn = String(tc.name || '').replace(/\s+/g, '');
        return tn === normSubj || tn === rawSubj.replace(/\s+/g, '');
      });
      if (exactNameCat) return exactNameCat.id;

      // 1단계(메인 교과군 설정)에서 설정한 과목 배정 값을 따름
      const mainData = (typeof getStep3Data === 'function') ? getStep3Data() : null;
      const mainCats = (mainData && Array.isArray(mainData.categories)) ? mainData.categories : [];
      const mainCatId = (typeof getSubjectCategory === 'function') ? getSubjectCategory(subject, null) : null;

      if (mainCatId) {
        const mainCat = mainCats.find(c => c.id === mainCatId);
        if (mainCat) {
          const byId = tCats.find(tc => tc.id === mainCat.id);
          if (byId) return byId.id;
          const normMainName = String(mainCat.name || '').replace(/[\s·]/g, '');
          const byName = tCats.find(tc => String(tc.name || '').replace(/[\s·]/g, '') === normMainName);
          if (byName) return byName.id;
        }
      }

      // 1단계 교과군이 아직 생성되지 않은 경우에만 PDF 2022 192개 마스터로 보조 매칭
      if (mainCats.length === 0 && typeof getDefault2022GroupForSubject === 'function') {
        const pdfGroup = getDefault2022GroupForSubject(subject);
        if (pdfGroup) {
          const normPdfG = pdfGroup.replace(/[\s·]/g, '');
          const matched = tCats.find(tc => {
            const n = String(tc.name || '');
            if (pdfGroup === '국어') return n === '국어' || n.includes('국어');
            if (pdfGroup === '수학') return n === '수학' || n.includes('수학');
            if (pdfGroup === '영어') return n === '영어' || n.includes('영어');
            if (pdfGroup === '사회') return n.includes('사회');
            if (pdfGroup === '과학') return n.includes('과학');
            if (pdfGroup === '체육') return n.includes('체육');
            if (pdfGroup === '예술') return n.includes('예술');
            return n.replace(/[\s·]/g, '') === normPdfG || n.includes(pdfGroup);
          }) || tCats.find(tc => {
            const n = String(tc.name || '');
            return n.includes('생활') || n.includes('교양') || n.includes('기술') || n.includes('정보') || n.includes('제2외국어');
          });
          if (matched) return matched.id;
        }
      }

      return null;
    }
    window.getTransferSubjectCategory = getTransferSubjectCategory;

    function openTransferCategoryManagerModal() {
      const modal = document.getElementById('transferCategoryManagerModal');
      if (!modal) return;

      const cfg = getTransferAuditConfig();
      if (!window._tcmActiveCategoryId || !cfg.categories.some(c => c.id === window._tcmActiveCategoryId)) {
        window._tcmActiveCategoryId = cfg.categories.length > 0 ? cfg.categories[0].id : null;
      }

      window._tcmHighlightedSubject = null;
      renderTcmModal();
      modal.classList.remove('hidden');
    }
    window.openTransferCategoryManagerModal = openTransferCategoryManagerModal;

    function closeTransferCategoryManagerModal() {
      const modal = document.getElementById('transferCategoryManagerModal');
      if (modal) modal.classList.add('hidden');
      renderTransferCategorySummaryTable();
    }
    window.closeTransferCategoryManagerModal = closeTransferCategoryManagerModal;

    function selectTcmActiveCategory(catId) {
      window._tcmActiveCategoryId = catId;
      window._tcmHighlightedSubject = null;
      renderTcmModal();
    }
    window.selectTcmActiveCategory = selectTcmActiveCategory;

    function updateTransferCategoryRequiredCredits(catId, value) {
      const cfg = getTransferAuditConfig();
      const cat = cfg.categories.find(c => c.id === catId);
      if (!cat) return;
      const num = parseFloat(value);
      cat.requiredCredits = (!isNaN(num) && num >= 0) ? num : 0;
      saveTransferAuditConfig(cfg);
      renderTcmModal();
      renderTransferCategorySummaryTable();
    }
    window.updateTransferCategoryRequiredCredits = updateTransferCategoryRequiredCredits;

    function addTransferCategoryPrompt() {
      const name = prompt('추가할 전입생용 교과군 이름을 입력하세요 (예: 기초, 탐구, 한국사 등):');
      if (!name || !name.trim()) return;
      const cfg = getTransferAuditConfig();
      const colors = ['blue', 'emerald', 'purple', 'amber', 'rose', 'cyan', 'indigo'];
      const newCat = {
        id: 'tcat_' + Date.now(),
        name: name.trim(),
        color: colors[cfg.categories.length % colors.length],
        requiredCredits: 0
      };
      cfg.categories.push(newCat);
      saveTransferAuditConfig(cfg);
      window._tcmActiveCategoryId = newCat.id;
      renderTcmModal();
      renderTransferCategorySummaryTable();
    }
    window.addTransferCategoryPrompt = addTransferCategoryPrompt;

    function deleteTransferCategory(catId) {
      const cfg = getTransferAuditConfig();
      const cat = cfg.categories.find(c => c.id === catId);
      if (!cat) return;
      if (!confirm(`[${cat.name}] 교과군을 전입생용 목록에서 삭제하시겠습니까?\n(앞의 3단계 교과군 설정에는 영향을 주지 않습니다)`)) return;

      cfg.categories = cfg.categories.filter(c => c.id !== catId);
      Object.keys(cfg.mappings).forEach(k => {
        if (cfg.mappings[k] === catId) delete cfg.mappings[k];
      });
      if (window._tcmActiveCategoryId === catId) {
        window._tcmActiveCategoryId = cfg.categories.length > 0 ? cfg.categories[0].id : null;
      }
      saveTransferAuditConfig(cfg);
      renderTcmModal();
      renderTransferCategorySummaryTable();
    }
    window.deleteTransferCategory = deleteTransferCategory;

    function moveTransferSubjectToLeft(subject) {
      try {
        if (typeof subject === 'string' && subject.includes('%')) subject = decodeURIComponent(subject);
      } catch (e) {}

      const activeCatId = window._tcmActiveCategoryId;
      if (!activeCatId) {
        alert('먼저 왼쪽에서 배정할 교과군을 선택해주세요.');
        return;
      }
      const cfg = getTransferAuditConfig();
      const raw = String(subject).trim();
      const clean = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(raw) : raw.replace(/[\(\[].*?[\)\]]/g, '').trim();
      const norm = (typeof normalizeSubject === 'function') ? normalizeSubject(clean) : clean.replace(/\s+/g, '');

      delete cfg.explicitlyUnmapped[raw];
      delete cfg.explicitlyUnmapped[clean];
      delete cfg.explicitlyUnmapped[norm];

      cfg.mappings[raw] = activeCatId;
      cfg.mappings[clean] = activeCatId;
      cfg.mappings[norm] = activeCatId;

      window._tcmHighlightedSubject = raw;
      saveTransferAuditConfig(cfg);
      renderTcmModal();
      renderTransferCategorySummaryTable();
    }
    window.moveTransferSubjectToLeft = moveTransferSubjectToLeft;

    function moveTransferSubjectToRight(subject) {
      try {
        if (typeof subject === 'string' && subject.includes('%')) subject = decodeURIComponent(subject);
      } catch (e) {}

      const cfg = getTransferAuditConfig();
      const raw = String(subject).trim();
      const clean = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(raw) : raw.replace(/[\(\[].*?[\)\]]/g, '').trim();
      const norm = (typeof normalizeSubject === 'function') ? normalizeSubject(clean) : clean.replace(/\s+/g, '');

      delete cfg.mappings[raw];
      delete cfg.mappings[clean];
      delete cfg.mappings[norm];

      cfg.explicitlyUnmapped[raw] = true;
      cfg.explicitlyUnmapped[clean] = true;
      cfg.explicitlyUnmapped[norm] = true;

      if (window._tcmSubjectFilters.catStatus === 'otherMapped') {
        window._tcmSubjectFilters.catStatus = 'unmapped';
        const sel = document.getElementById('tcmFilterCatStatus');
        if (sel) sel.value = 'unmapped';
      }

      window._tcmHighlightedSubject = raw;
      saveTransferAuditConfig(cfg);
      renderTcmModal();
      renderTransferCategorySummaryTable();
    }
    window.moveTransferSubjectToRight = moveTransferSubjectToRight;

    function setTcmSubjectFilter(key, value) {
      window._tcmSubjectFilters[key] = value;
      renderTcmModal();
    }
    window.setTcmSubjectFilter = setTcmSubjectFilter;

    function resetTcmSubjectFilters() {
      window._tcmSubjectFilters = { source: 'all', catStatus: 'unmapped', search: '' };
      const s = document.getElementById('tcmFilterSource');
      const c = document.getElementById('tcmFilterCatStatus');
      const q = document.getElementById('tcmFilterSearch');
      if (s) s.value = 'all';
      if (c) c.value = 'unmapped';
      if (q) q.value = '';
      renderTcmModal();
    }
    window.resetTcmSubjectFilters = resetTcmSubjectFilters;

    // Auto-recommend transfer categories removed (use 2022 master PDF groups)

    function renderTcmModal() {
      const cfg = getTransferAuditConfig();
      const cats = cfg.categories || [];

      const catCountBadge = document.getElementById('tcmCategoryCountBadge');
      if (catCountBadge) catCountBadge.textContent = `${cats.length}개`;

      // 교과군 설정(과목 배정) 상태는 표시하지 않고 전입생 이수조건(필수 학점)만 설정
      const catsContainer = document.getElementById('tcmCategoriesList');
      if (catsContainer) {
        if (cats.length === 0) {
          catsContainer.innerHTML = '<div class="col-span-2 p-6 text-center text-xs text-slate-400 border border-dashed border-slate-200 rounded-xl bg-white">등록된 교과군이 없습니다. 상단의 [교과군 항목 가져오기] 또는 [+ 교과군 추가]를 눌러주세요.</div>';
        } else {
          catsContainer.innerHTML = cats.map(c => {
            const col = STEP3_COLOR_SCHEMES[c.color] || STEP3_COLOR_SCHEMES.blue;
            const reqCr = Number(c.requiredCredits || 0);
            const isMaxRule = isCombinedKorEngMathExactName(c.name);

            return `
              <div class="p-3 rounded-2xl border border-slate-200 bg-white shadow-2xs flex items-center justify-between gap-2.5">
                <div class="flex items-center gap-2 min-w-0 flex-1 flex-wrap">
                  <span class="w-2.5 h-2.5 rounded-full shrink-0 ${col.dot}"></span>
                  <span class="text-sm font-black text-slate-900 truncate">${escapeHtml(c.name)}</span>
                  <span class="text-xs font-bold text-slate-400">:</span>
                  <div class="flex items-center gap-1.5 shrink-0">
                    <input type="number" min="0" max="200" step="1" value="${reqCr}"
                           onchange="window.updateTransferCategoryRequiredCredits('${c.id}', this.value)"
                           class="w-16 px-2 py-1 text-xs font-black text-center border border-slate-300 rounded-xl bg-amber-50/40 text-amber-900 focus:ring-2 focus:ring-amber-400 outline-none" />
                    <span class="text-xs font-bold ${isMaxRule ? 'text-purple-700' : 'text-slate-600'}">${isMaxRule ? '학점 이하' : '학점 이상'}</span>
                  </div>
                </div>
                <button type="button" onclick="window.deleteTransferCategory('${c.id}')" class="px-2 py-1 text-[11px] font-bold text-rose-700 bg-rose-50 hover:bg-rose-100 rounded-lg border border-rose-200 cursor-pointer shrink-0">삭제</button>
              </div>
            `;
          }).join('');
        }
      }
    }
    window.renderTcmModal = renderTcmModal;

    function getFutureDesignatedSubjectsForTransfer(studentGrade) {
      const gNum = parseInt(String(studentGrade || '').replace(/[^0-9]/g, ''), 10);
      let targetGradeNums = [];
      if (gNum === 2) targetGradeNums = [2, 3];
      else if (gNum === 3) targetGradeNums = [3];
      else return [];

      const list = [];
      const seen = new Set();

      const addDesignated = (subj, gradeVal, semVal, creditVal) => {
        if (!subj) return;
        const g = parseInt(String(gradeVal || '').replace(/[^0-9]/g, ''), 10);
        if (!targetGradeNums.includes(g)) return;
        const sem = parseInt(String(semVal || '1').replace(/[^0-9]/g, ''), 10) || 1;
        const cleanS = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(subj) : String(subj).trim();
        const normS = (typeof normalizeSubject === 'function') ? normalizeSubject(cleanS) : cleanS.replace(/\s+/g, '');
        const semKey = `${g}-${sem}`;
        const dedupeKey = `${semKey}::${normS}`;
        if (seen.has(dedupeKey)) return;
        seen.add(dedupeKey);
        const cr = parseFloat(creditVal) || (typeof getStep3SubjectCredit === 'function' ? getStep3SubjectCredit(cleanS, `${g}학년`) : 4);
        list.push({
          subject: cleanS,
          credit: cr,
          sem: semKey,
          isFutureDesignated: true
        });
      };

      // 1. NEIS 입학생 교육과정 편성표에서 학교지정 과목 추출
      const activeYear = MultiState?.activeAcademicYear || '2027학년도';
      const neisMap = MultiState?.neisCurriculumsByAcademicYear?.[activeYear] || {};
      const neisSources = [];
      if (AppState?.neisCurriculum?.subjects) neisSources.push(AppState.neisCurriculum);
      Object.values(neisMap).forEach(nd => {
        if (nd && Array.isArray(nd.subjects)) neisSources.push(nd);
      });
      neisSources.forEach(nd => {
        (nd.subjects || []).forEach(s => {
          if (!s || !s.subject) return;
          if (s.type === '학교지정') {
            addDesignated(s.subject, s.gradeStr || s.grade, s.semester, s.hours);
          }
        });
      });

      // 2. 본교 교육과정(getAllGradesCurriculum)에서 학교지정 과목 보완
      if (typeof getAllGradesCurriculum === 'function') {
        (getAllGradesCurriculum() || []).forEach(c => {
          if (!c || !c.subject || c.status === '폐강') return;
          if (c.category === '지정' || c.category === '학교지정') {
            addDesignated(c.subject, c.grade, c.semester, c.hours);
          }
        });
      }

      return list;
    }

    function computeStudentTransferCategoryBreakdown(st) {
      const cfg = getTransferAuditConfig();
      const cats = cfg.categories || [];
      const byCat = {};
      cats.forEach(c => {
        byCat[c.id] = {
          category: c,
          totalCredits: 0,
          subjects: []
        };
      });
      const unmapped = {
        totalCredits: 0,
        subjects: []
      };

      const combinedKemCat = cats.find(c => isCombinedKorEngMathExactName(c.name));
      const kemSubCatIds = new Set(cats.filter(c => isKorOrEngOrMathCategoryName(c.name)).map(c => c.id));
      const combinedLifeCat = cats.find(c => isCombinedLifeLiberalExactName(c.name));
      const lifeSubCatIds = new Set(cats.filter(c => isLifeLiberalSubCategoryName(c.name)).map(c => c.id));

      const rawList = Array.isArray(st.subjects) ? st.subjects : [];
      const seenSemSubj = new Set();
      const subjList = [];

      rawList.forEach(item => {
        if (!item || !item.subject) return;
        const cleanS = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(item.subject) : item.subject;
        const normS = (typeof normalizeSubject === 'function') ? normalizeSubject(cleanS) : cleanS.replace(/\s+/g, '');
        const semStr = String(item.sem || '');
        seenSemSubj.add(`${semStr}::${normS}`);
        subjList.push(item);
      });

      // 예비 2학년(2·3학년 지정과목), 예비 3학년(3학년 지정과목) 향후 이수 예정 지정과목 포함
      const futureDesignated = getFutureDesignatedSubjectsForTransfer(st.grade);
      futureDesignated.forEach(fd => {
        const normS = (typeof normalizeSubject === 'function') ? normalizeSubject(fd.subject) : fd.subject.replace(/\s+/g, '');
        if (!seenSemSubj.has(`${fd.sem}::${normS}`)) {
          seenSemSubj.add(`${fd.sem}::${normS}`);
          subjList.push(fd);
        }
      });

      subjList.forEach(item => {
        if (!item || !item.subject) return;
        const cr = Number(item.credit || 0);
        const catId = getTransferSubjectCategory(item.subject);
        const entry = {
          subject: item.subject,
          credit: cr,
          sem: item.sem || '',
          isFutureDesignated: !!item.isFutureDesignated,
          sourceType: item.sourceType || (item.isFutureDesignated ? 'futureDesignated' : 'prior')
        };
        if (catId && byCat[catId]) {
          byCat[catId].totalCredits += cr;
          byCat[catId].subjects.push(entry);
          if (combinedKemCat && byCat[combinedKemCat.id] && kemSubCatIds.has(catId)) {
            byCat[combinedKemCat.id].totalCredits += cr;
            byCat[combinedKemCat.id].subjects.push(entry);
          }
          if (combinedLifeCat && byCat[combinedLifeCat.id] && lifeSubCatIds.has(catId)) {
            byCat[combinedLifeCat.id].totalCredits += cr;
            byCat[combinedLifeCat.id].subjects.push(entry);
          }
        } else {
          unmapped.totalCredits += cr;
          unmapped.subjects.push(entry);
        }
      });

      const catSummaries = cats.map(c => {
        const rec = byCat[c.id];
        const reqCr = Number(c.requiredCredits || 0);
        const isMaxRule = isCombinedKorEngMathExactName(c.name);
        const isMet = isMaxRule
          ? (reqCr <= 0 || rec.totalCredits <= reqCr)
          : (reqCr <= 0 || rec.totalCredits >= reqCr);
        const deficit = (!isMaxRule && reqCr > 0) ? Math.max(0, reqCr - rec.totalCredits) : 0;
        const excess = (isMaxRule && reqCr > 0) ? Math.max(0, rec.totalCredits - reqCr) : 0;
        return {
          category: c,
          totalCredits: rec.totalCredits,
          requiredCredits: reqCr,
          subjects: rec.subjects,
          isMaxRule,
          isMet,
          deficit,
          excess
        };
      });

      const failedCats = catSummaries.filter(s => !s.isMet);
      return {
        catSummaries,
        unmapped,
        failedCats,
        subjList,
        isAllPass: failedCats.length === 0
      };
    }

    function getStep1StudentCandidatesForTransfer(options = {}) {
      if (MultiState?.activeGrade !== '전체' && typeof syncCurrentToMulti === 'function') {
        syncCurrentToMulti();
      }
      const targetGrade = options.grade || 'all';
      const nameQuery = String(options.nameQuery || '').trim().toLowerCase();
      const keysSet = options.keysSet instanceof Set ? options.keysSet : null;

      const candidateMap = new Map();
      const acadData = (typeof getAcadData === 'function') ? getAcadData() : {};
      const y = MultiState?.activeYear;
      const currAY = MultiState?.activeAcademicYear || '2027학년도';
      const dateList = (MultiState?.datesByAcademicYear && MultiState.datesByAcademicYear[currAY]) || MultiState?.yearsList || [];

      const getLatestGradeStudents = (gLabel) => {
        if (MultiState?.activeGrade === gLabel && Array.isArray(AppState?.students) && AppState.students.length > 0) {
          return AppState.students;
        }
        if (Array.isArray(acadData[y]?.[gLabel]?.students) && acadData[y][gLabel].students.length > 0) {
          return acadData[y][gLabel].students;
        }
        for (const d of dateList) {
          if (Array.isArray(acadData[d]?.[gLabel]?.students) && acadData[d][gLabel].students.length > 0) {
            return acadData[d][gLabel].students;
          }
        }
        return [];
      };

      const getLatestGradePriorStudents = (gLabel) => {
        if (MultiState?.activeGrade === gLabel && Array.isArray(AppState?.priorData?.students) && AppState.priorData.students.length > 0) {
          return AppState.priorData.students;
        }
        if (Array.isArray(acadData[y]?.[gLabel]?.priorData?.students) && acadData[y][gLabel].priorData.students.length > 0) {
          return acadData[y][gLabel].priorData.students;
        }
        for (const d of dateList) {
          if (Array.isArray(acadData[d]?.[gLabel]?.priorData?.students) && acadData[d][gLabel].priorData.students.length > 0) {
            return acadData[d][gLabel].priorData.students;
          }
        }
        return [];
      };

      const addOrMergeStudent = (st, gradeLabel, priorStudents) => {
        if (!st || !st.name) return;
        const sName = String(st.name).trim();
        // 이름 필터가 있으면 가장 먼저 걸러내어 불필요한 O(N^2) 과목/학점 연산을 건너뜀
        if (nameQuery && !sName.toLowerCase().includes(nameQuery)) return;

        const cNum = String(parseInt(String(st.classNum || '1').replace(/[^0-9]/g, ''), 10) || 1);
        const sNum = String(parseInt(String(st.studentNum || '01').replace(/[^0-9]/g, ''), 10) || 1);
        const key = `${gradeLabel}::${cNum}::${sNum}::${sName}`;
        if (keysSet && !keysSet.has(key)) return;

        if (!candidateMap.has(key)) {
          candidateMap.set(key, {
            key,
            grade: gradeLabel,
            classNum: cNum,
            studentNum: sNum,
            studentIdStr: `${cNum}-${sNum.padStart(2, '0')}`,
            name: sName,
            sem1: Array.isArray(st.sem1) ? [...st.sem1] : [],
            sem2: Array.isArray(st.sem2) ? [...st.sem2] : [],
            credits: { '1-1': 0, '1-2': 0, '2-1': 0, '2-2': 0, '3-1': 0, '3-2': 0 },
            subjects: [],
            _seen: new Set()
          });
        }
        const rec = candidateMap.get(key);
        if (Array.isArray(st.sem1) && st.sem1.length > 0 && rec.sem1.length === 0) rec.sem1 = [...st.sem1];
        if (Array.isArray(st.sem2) && st.sem2.length > 0 && rec.sem2.length === 0) rec.sem2 = [...st.sem2];

        // 1) 교과학습발달상황(기이수 과목) 학점 수집
        let priorSt = null;
        if (Array.isArray(st.courseDetails) && st.courseDetails.length > 0) {
          priorSt = st;
        } else if (Array.isArray(priorStudents) && typeof findMatchingPriorStudent === 'function') {
          priorSt = findMatchingPriorStudent(priorStudents, cNum, sNum, sName);
        }
        if (priorSt && Array.isArray(priorSt.courseDetails)) {
          priorSt.courseDetails.forEach(cd => {
            if (!cd || !cd.subject) return;
            const cleanS = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(cd.subject) : cd.subject;
            const isPlacementSem2 = (cd.source === '학생편성현황' || Number(cd.uploadSem) === 2);
            let semStr = '1-1';
            if (isPlacementSem2) {
              semStr = (gradeLabel === '3학년') ? '2-2' : '1-2';
            } else {
              const gNum = cd.grade ? (String(cd.grade).replace(/[^0-9]/g, '') || '1') : (gradeLabel === '3학년' ? '2' : '1');
              const sNumVal = cd.semester || cd.uploadSem || 1;
              semStr = `${gNum}-${sNumVal}`;
            }
            const dedupeKey = `${semStr}::${cleanS}`;
            if (!rec._seen.has(dedupeKey)) {
              rec._seen.add(dedupeKey);
              const targetGradeForCredit = isPlacementSem2 ? (gradeLabel === '3학년' ? '2학년' : '1학년') : (cd.grade || gradeLabel);
              const cr = parseFloat(cd.credit) || (typeof getStep3SubjectCredit === 'function' ? getStep3SubjectCredit(cleanS, targetGradeForCredit) : 4);
              rec.subjects.push({ subject: cleanS, credit: cr, sem: semStr, sourceType: isPlacementSem2 ? 'placement' : 'prior' });
              if (rec.credits[semStr] !== undefined) rec.credits[semStr] += cr;
            }
          });
        }

        // 2) 수강신청 조사 선택 과목 학점 수집
        const addChoiceList = (arr, semTag) => {
          if (!Array.isArray(arr)) return;
          arr.forEach(subj => {
            if (!subj) return;
            const cleanS = (typeof getBaseSubjectName === 'function') ? getBaseSubjectName(subj) : subj;
            const dedupeKey = `${semTag}::${cleanS}`;
            if (!rec._seen.has(dedupeKey)) {
              rec._seen.add(dedupeKey);
              const cr = (typeof getStep3SubjectCredit === 'function') ? getStep3SubjectCredit(cleanS, gradeLabel) : 4;
              rec.subjects.push({ subject: cleanS, credit: cr, sem: semTag, sourceType: 'survey' });
              if (rec.credits[semTag] !== undefined) rec.credits[semTag] += cr;
            }
          });
        };
        const filteredClone = filterStudentChoicesByStep2(
          [{ sem1: [...(st.sem1 || [])], sem2: [...(st.sem2 || [])] }],
          gradeLabel
        )[0];
        addChoiceList(filteredClone?.sem1, `${gradeLabel.replace(/[^0-9]/g, '') || '2'}-1`);
        addChoiceList(filteredClone?.sem2, `${gradeLabel.replace(/[^0-9]/g, '') || '2'}-2`);
      };

      let targetGrades = (targetGrade === '2학년' || targetGrade === '3학년') ? [targetGrade] : ['2학년', '3학년'];
      if (keysSet && keysSet.size > 0) {
        const keyGrades = new Set();
        keysSet.forEach(k => {
          const g = String(k).split('::')[0];
          if (g === '2학년' || g === '3학년') keyGrades.add(g);
        });
        if (keyGrades.size > 0) targetGrades = Array.from(keyGrades);
      }
      targetGrades.forEach(gLabel => {
        const surveyList = getLatestGradeStudents(gLabel);
        const priorList = getLatestGradePriorStudents(gLabel);
        if (Array.isArray(surveyList)) {
          surveyList.forEach(st => addOrMergeStudent(st, gLabel, priorList));
        }
        if (Array.isArray(priorList)) {
          priorList.forEach(st => addOrMergeStudent(st, gLabel, priorList));
        }
      });

      return Array.from(candidateMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    }
    window.getStep1StudentCandidatesForTransfer = getStep1StudentCandidatesForTransfer;

    function getRegisteredTransferStudentKeys() {
      if (!Array.isArray(MultiState.registeredTransferStudents)) {
        MultiState.registeredTransferStudents = [];
      }
      return MultiState.registeredTransferStudents;
    }

    function searchStep1StudentRosterOnly(nameQuery) {
      const q = String(nameQuery || '').trim().toLowerCase();
      if (!q) return [];
      const rosterMap = new Map();
      const acadData = (typeof getAcadData === 'function') ? getAcadData() : {};
      const y = MultiState?.activeYear;
      const currAY = MultiState?.activeAcademicYear || '2027학년도';
      const dateList = (MultiState?.datesByAcademicYear && MultiState.datesByAcademicYear[currAY]) || MultiState?.yearsList || [];

      const getLatestGradeBucket = (gLabel) => {
        if (MultiState?.activeGrade === gLabel && (AppState?.students?.length > 0 || AppState?.priorData?.students?.length > 0)) {
          return { students: AppState.students, priorData: AppState.priorData };
        }
        if (acadData[y]?.[gLabel]?.students?.length > 0 || acadData[y]?.[gLabel]?.priorData?.students?.length > 0) {
          return acadData[y][gLabel];
        }
        for (const d of dateList) {
          if (acadData[d]?.[gLabel]?.students?.length > 0 || acadData[d]?.[gLabel]?.priorData?.students?.length > 0) {
            return acadData[d][gLabel];
          }
        }
        return null;
      };

      const collectNameOnly = (arr, gLabel) => {
        if (!Array.isArray(arr)) return;
        arr.forEach(st => {
          if (!st || !st.name) return;
          const sName = String(st.name).trim();
          if (!sName.toLowerCase().includes(q)) return;
          const cNum = String(st.classNum || '1').replace(/[^0-9]/g, '') || '1';
          const sNum = String(st.studentNum || '01').replace(/[^0-9]/g, '') || '01';
          const key = `${gLabel}::${cNum}::${sNum}::${sName}`;
          if (!rosterMap.has(key)) {
            rosterMap.set(key, {
              key,
              grade: gLabel,
              classNum: cNum,
              studentNum: sNum,
              studentIdStr: `${cNum}-${sNum.padStart(2, '0')}`,
              name: sName
            });
          }
        });
      };

      ['2학년', '3학년'].forEach(gLabel => {
        const bucket = getLatestGradeBucket(gLabel);
        collectNameOnly(bucket?.students, gLabel);
        collectNameOnly(bucket?.priorData?.students, gLabel);
        if (MultiState?.activeGrade === gLabel && AppState?.priorData?.students) {
          collectNameOnly(AppState.priorData.students, gLabel);
        }
      });

      return Array.from(rosterMap.values()).sort((a, b) => a.name.localeCompare(b.name, 'ko'));
    }

    let _transferSuggestActiveIdx = -1;

    function updateTransferSuggestHighlight() {
      const suggestEl = document.getElementById('caTransferStudentSuggestList');
      if (!suggestEl) return;
      const items = Array.from(suggestEl.querySelectorAll('.transfer-suggest-item'));
      items.forEach((el, idx) => {
        if (idx === _transferSuggestActiveIdx) {
          el.classList.add('bg-amber-100', 'ring-2', 'ring-inset', 'ring-amber-400');
          el.scrollIntoView({ block: 'nearest' });
        } else {
          el.classList.remove('bg-amber-100', 'ring-2', 'ring-inset', 'ring-amber-400');
        }
      });
    }

    function onTransferStudentInputReset() {
      _transferSuggestActiveIdx = -1;
      const suggestEl = document.getElementById('caTransferStudentSuggestList');
      if (suggestEl) suggestEl.classList.add('hidden');
    }
    window.onTransferStudentInputReset = onTransferStudentInputReset;

    function handleTransferStudentInputKeydown(event) {
      if (!event || event.isComposing) return;
      const suggestEl = document.getElementById('caTransferStudentSuggestList');
      const isListOpen = suggestEl && !suggestEl.classList.contains('hidden');
      const items = isListOpen ? Array.from(suggestEl.querySelectorAll('.transfer-suggest-item')) : [];

      if (event.key === 'ArrowDown') {
        if (!isListOpen || items.length === 0) return;
        event.preventDefault();
        _transferSuggestActiveIdx = (_transferSuggestActiveIdx + 1) % items.length;
        updateTransferSuggestHighlight();
      } else if (event.key === 'ArrowUp') {
        if (!isListOpen || items.length === 0) return;
        event.preventDefault();
        _transferSuggestActiveIdx = _transferSuggestActiveIdx <= 0 ? items.length - 1 : _transferSuggestActiveIdx - 1;
        updateTransferSuggestHighlight();
      } else if (event.key === 'Escape') {
        if (isListOpen) {
          event.preventDefault();
          suggestEl.classList.add('hidden');
          _transferSuggestActiveIdx = -1;
        }
      } else if (event.key === 'Enter') {
        event.preventDefault();
        if (isListOpen && _transferSuggestActiveIdx >= 0 && items[_transferSuggestActiveIdx]) {
          const encodedKey = items[_transferSuggestActiveIdx].getAttribute('data-student-key');
          if (encodedKey) {
            selectTransferStudentCandidate(encodedKey);
          }
        } else {
          searchTransferStudentCandidates();
        }
      }
    }
    window.handleTransferStudentInputKeydown = handleTransferStudentInputKeydown;

    function searchTransferStudentCandidates() {
      const inp = document.getElementById('caTransferStudentNameInput');
      const suggestEl = document.getElementById('caTransferStudentSuggestList');
      if (!suggestEl) return;
      _transferSuggestActiveIdx = -1;
      const q = String(inp?.value || '').trim().toLowerCase();
      if (!q) {
        alert('조회할 전입생 이름을 입력해주세요.');
        if (inp) inp.focus();
        return;
      }

      // 명단에서만 초고속 검색 (과목/학점 분석은 [적용] 시 실행)
      const candidates = searchStep1StudentRosterOnly(q);
      if (candidates.length === 0) {
        suggestEl.innerHTML = '<div class="p-3 text-xs text-slate-400 text-center">1단계 명단에서 일치하는 이름이 없습니다.</div>';
        suggestEl.classList.remove('hidden');
        return;
      }

      const regKeys = new Set(getRegisteredTransferStudentKeys());
      suggestEl.innerHTML = candidates.slice(0, 30).map((c, idx) => {
        const isReg = regKeys.has(c.key);
        const encKey = encodeURIComponent(c.key);
        return `
          <div data-student-key="${encKey}"
               onclick="window.selectTransferStudentCandidate('${encKey}')"
               onmouseenter="window.setTransferSuggestActiveIdx(${idx})"
               class="transfer-suggest-item px-3 py-2 hover:bg-amber-50/70 transition flex items-center justify-between gap-2 cursor-pointer">
            <div class="flex items-center gap-2 min-w-0">
              <span class="text-xs font-black text-slate-900">${escapeHtml(c.name)}</span>
              <span class="text-[11px] font-bold text-slate-500">${escapeHtml(c.grade)} ${escapeHtml(c.studentIdStr)}</span>
            </div>
            ${isReg
              ? '<span class="px-2.5 py-1 rounded-lg bg-emerald-100 text-emerald-800 text-[11px] font-black shrink-0">✓ 등록됨</span>'
              : `<button type="button" onclick="event.stopPropagation(); window.selectTransferStudentCandidate('${encKey}')" class="px-2.5 py-1 rounded-lg bg-amber-500 hover:bg-amber-600 text-white text-[11px] font-black shadow-2xs transition cursor-pointer shrink-0">등록</button>`}
          </div>
        `;
      }).join('');
      suggestEl.classList.remove('hidden');
    }
    window.searchTransferStudentCandidates = searchTransferStudentCandidates;
    window.onTransferStudentNameInput = searchTransferStudentCandidates;
    window.setTransferSuggestActiveIdx = function(idx) {
      _transferSuggestActiveIdx = idx;
      updateTransferSuggestHighlight();
    };

    function selectTransferStudentCandidate(encodedKey) {
      const key = decodeURIComponent(encodedKey);
      const reg = getRegisteredTransferStudentKeys();
      if (!reg.includes(key)) {
        reg.push(key);
        if (typeof saveAllState === 'function') saveAllState();
      }
      _transferSuggestActiveIdx = -1;
      const inp = document.getElementById('caTransferStudentNameInput');
      if (inp) {
        inp.value = '';
      }
      const suggestEl = document.getElementById('caTransferStudentSuggestList');
      if (suggestEl) suggestEl.classList.add('hidden');
      renderRegisteredTransferStudentChips();
      if (inp) inp.focus();
    }
    window.selectTransferStudentCandidate = selectTransferStudentCandidate;

    function applyTransferStudentAnalysis() {
      const regKeys = getRegisteredTransferStudentKeys();
      if (regKeys.length === 0) {
        alert('먼저 이름을 조회하여 전입생을 등록한 뒤 [적용]을 눌러주세요.');
        return;
      }
      // 등록된 전입생의 학년·반·번호·이름만 타깃팅하여 분석 작업 실시
      const candMap = new Map(getStep1StudentCandidatesForTransfer({ keysSet: new Set(regKeys) }).map(c => [c.key, c]));
      window._appliedTransferAnalysisList = regKeys.map(k => candMap.get(k)).filter(Boolean);
      window._creditAuditStudents = window._appliedTransferAnalysisList;
      MultiState.transferAnalysisApplied = true;
      if (typeof renderCreditAuditTable === 'function') renderCreditAuditTable();
      renderTransferCategorySummaryTable(window._appliedTransferAnalysisList);
      saveCreditAuditStateToMulti();
    }
    window.applyTransferStudentAnalysis = applyTransferStudentAnalysis;

    function registerTransferStudentFromInput() {
      searchTransferStudentCandidates();
    }
    window.registerTransferStudentFromInput = registerTransferStudentFromInput;

    function removeRegisteredTransferStudent(encodedKey) {
      const key = decodeURIComponent(encodedKey);
      const reg = getRegisteredTransferStudentKeys();
      const idx = reg.indexOf(key);
      if (idx !== -1) {
        reg.splice(idx, 1);
        if (Array.isArray(window._appliedTransferAnalysisList)) {
          window._appliedTransferAnalysisList = window._appliedTransferAnalysisList.filter(s => s.key !== key);
        }
        if (typeof saveAllState === 'function') saveAllState();
        renderTransferCategorySummaryTable(window._appliedTransferAnalysisList || []);
      }
    }
    window.removeRegisteredTransferStudent = removeRegisteredTransferStudent;

    function clearRegisteredTransferStudents() {
      MultiState.registeredTransferStudents = [];
      MultiState.transferAnalysisApplied = false;
      window._appliedTransferAnalysisList = [];
      window._creditAuditStudents = [];
      if (typeof renderCreditAuditTable === 'function') renderCreditAuditTable();
      renderTransferCategorySummaryTable([]);
      saveCreditAuditStateToMulti();
    }
    window.clearRegisteredTransferStudents = clearRegisteredTransferStudents;

    function renderRegisteredTransferStudentChips() {
      const container = document.getElementById('caRegisteredTransferStudentsChips');
      if (!container) return;
      const regKeys = getRegisteredTransferStudentKeys();
      if (regKeys.length === 0) {
        container.innerHTML = '<span class="text-[11px] text-slate-400">등록된 전입생이 없습니다. 이름 조회 후 [등록] → [적용]을 누르세요.</span>';
        return;
      }
      container.innerHTML = regKeys.map(k => {
        const parts = String(k).split('::');
        const gLabel = parts[0] || '';
        const cNum = parts[1] || '';
        const sNum = (parts[2] || '').padStart(2, '0');
        const name = parts[3] || k;
        const label = gLabel ? `${name} (${gLabel} ${cNum}-${sNum})` : name;
        return `
          <span class="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-xs font-bold">
            <span>${escapeHtml(label)}</span>
            <button type="button" onclick="window.removeRegisteredTransferStudent('${encodeURIComponent(k)}')" class="text-amber-700 hover:text-rose-700 font-black cursor-pointer">✕</button>
          </span>
        `;
      }).join('');
    }

    function renderTransferCategorySummaryTable(overrideList = null) {
      const cfg = getTransferAuditConfig();
      const cats = cfg.categories || [];
      const tbody = document.getElementById('caTransferCategoryTableBody');
      const emptyState = document.getElementById('caTransferCategoryEmptyState');
      const countBadge = document.getElementById('caTransferCategoryCountBadge');
      const reqBadgesEl = document.getElementById('caTransferRequiredBadges');
      const cardSummaryEl = document.getElementById('caTransferConfigSummary');

      renderRegisteredTransferStudentChips();

      if (cardSummaryEl) {
        if (cats.length === 0) {
          cardSummaryEl.textContent = '등록된 교과군 없음 (클릭하여 교과군 및 필수 학점 설정)';
        } else {
          const parts = cats.map(c => `${c.name}(${Number(c.requiredCredits || 0)})`);
          cardSummaryEl.textContent = `적용 교과군(${cats.length}개): ${parts.join(' · ')}`;
        }
      }

      if (reqBadgesEl) {
        if (cats.length === 0) {
          reqBadgesEl.innerHTML = '<span class="text-[11px] text-slate-400">등록된 교과군 없음</span>';
        } else {
          reqBadgesEl.innerHTML = cats.map(c => {
            const col = STEP3_COLOR_SCHEMES[c.color] || STEP3_COLOR_SCHEMES.blue;
            const reqCr = Number(c.requiredCredits || 0);
            const isMaxRule = isCombinedKorEngMathExactName(c.name);
            return `<span class="text-[10px] font-bold px-2 py-0.5 rounded-full border ${col.badge}">${escapeHtml(c.name)}: ${reqCr > 0 ? (reqCr + (isMaxRule ? '학점 이하' : '학점 이상')) : '기준 미설정'}</span>`;
          }).join('');
        }
      }

      let list = [];
      if (Array.isArray(overrideList)) {
        list = [...overrideList];
      } else if (Array.isArray(window._appliedTransferAnalysisList) && window._appliedTransferAnalysisList.length > 0) {
        list = [...window._appliedTransferAnalysisList];
      } else {
        list = [...(window._creditAuditStudents || [])];
      }
      list.sort((a, b) => {
        const gA = parseInt(String(a.grade || '99').replace(/[^0-9]/g, ''), 10) || 99;
        const gB = parseInt(String(b.grade || '99').replace(/[^0-9]/g, ''), 10) || 99;
        if (gA !== gB) return gA - gB;
        const cA = parseInt(String(a.classNum || '0').replace(/[^0-9]/g, ''), 10) || 0;
        const cB = parseInt(String(b.classNum || '0').replace(/[^0-9]/g, ''), 10) || 0;
        if (cA !== cB) return cA - cB;
        const nA = parseInt(String(a.studentNum || '0').replace(/[^0-9]/g, ''), 10) || 0;
        const nB = parseInt(String(b.studentNum || '0').replace(/[^0-9]/g, ''), 10) || 0;
        if (nA !== nB) return nA - nB;
        return String(a.name || '').localeCompare(String(b.name || ''), 'ko');
      });
      if (countBadge) countBadge.textContent = `${list.length}명`;

      const detailSection = document.getElementById('caTransferDetailSection');
      if (!tbody) return;
      if (list.length === 0) {
        tbody.innerHTML = '';
        if (emptyState) emptyState.classList.remove('hidden');
        if (detailSection) detailSection.classList.add('hidden');
        window._transferSummaryRowsCache = [];
        return;
      }

      if (emptyState) emptyState.classList.add('hidden');
      if (detailSection) detailSection.classList.remove('hidden');

      window._transferSummaryRowsCache = list.map(st => ({
        st,
        bd: computeStudentTransferCategoryBreakdown(st)
      }));

      if (typeof window._transferDetailActiveIdx !== 'number' || window._transferDetailActiveIdx >= list.length || window._transferDetailActiveIdx < 0) {
        window._transferDetailActiveIdx = 0;
      }

      // 1) 요약 테이블 (학년, 학생명, 충족, 부족 - 과목 목록 제외)
      tbody.innerHTML = window._transferSummaryRowsCache.map((row, idx) => {
        const { st, bd } = row;
        const metCats = bd.catSummaries.filter(cs => cs.requiredCredits > 0 && cs.isMet);
        const failCats = bd.catSummaries.filter(cs => cs.requiredCredits > 0 && !cs.isMet);

        const metHtml = metCats.length > 0
          ? metCats.map(cs => `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold bg-emerald-50 text-emerald-800 border border-emerald-200">${escapeHtml(cs.category.name)}(${cs.totalCredits}/${cs.requiredCredits})</span>`).join(' ')
          : '<span class="text-[11px] text-slate-400">-</span>';

        const failHtml = failCats.length > 0
          ? failCats.map(cs => {
              const diffTxt = cs.isMaxRule ? `+${cs.excess} 초과` : `-${cs.deficit} 부족`;
              return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-50 text-rose-800 border border-rose-200">${escapeHtml(cs.category.name)}(${cs.totalCredits}/${cs.requiredCredits} · ${diffTxt})</span>`;
            }).join(' ')
          : '<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">✅ 전체 충족</span>';

        const isSel = idx === window._transferDetailActiveIdx;
        return `
          <tr onclick="window.selectTransferDetailStudent(${idx})" class="cursor-pointer transition-colors ${isSel ? 'bg-amber-50/70' : 'hover:bg-slate-50/80'}">
            <td class="p-2.5 text-center font-bold border-r border-slate-200 whitespace-nowrap align-top">
              <span class="px-1.5 py-0.5 rounded text-[10px] font-black ${st.grade === '2학년' ? 'bg-sky-100 text-sky-800 border border-sky-300' : 'bg-purple-100 text-purple-800 border border-purple-300'}">
                ${escapeHtml(st.grade || '전입생')}
              </span>
            </td>
            <td class="p-2.5 text-center font-black text-slate-900 border-r border-slate-200 whitespace-nowrap align-top">
              <span>${escapeHtml(st.name)}</span>
              ${st.studentIdStr ? `<span class="text-[10px] font-bold text-slate-400 ml-1">(${escapeHtml(st.studentIdStr)})</span>` : ''}
            </td>
            <td class="p-2.5 border-r border-slate-200 align-top">
              <div class="flex flex-wrap gap-1">${metHtml}</div>
            </td>
            <td class="p-2.5 align-top">
              <div class="flex flex-wrap gap-1">${failHtml}</div>
            </td>
          </tr>
        `;
      }).join('');

      renderTransferDetailStudentSection();
    }
    window.renderTransferCategorySummaryTable = renderTransferCategorySummaryTable;

    function selectTransferDetailStudent(idx) {
      window._transferDetailActiveIdx = idx;
      renderTransferDetailStudentSection();
      // 요약 테이블 선택 행 하이라이트 갱신
      const tbody = document.getElementById('caTransferCategoryTableBody');
      if (tbody) {
        Array.from(tbody.querySelectorAll('tr')).forEach((tr, i) => {
          tr.classList.toggle('bg-amber-50/70', i === idx);
        });
      }
    }
    window.selectTransferDetailStudent = selectTransferDetailStudent;

    function renderTransferDetailStudentSection() {
      const tabsEl = document.getElementById('caTransferDetailStudentTabs');
      const panelEl = document.getElementById('caTransferDetailStudentPanel');
      const cache = window._transferSummaryRowsCache || [];
      if (!tabsEl || !panelEl || cache.length === 0) return;

      const activeIdx = Math.min(Math.max(0, window._transferDetailActiveIdx || 0), cache.length - 1);

      // 2) 학생명(학년 포함) 탭
      tabsEl.innerHTML = cache.map((row, idx) => {
        const { st, bd } = row;
        const isActive = idx === activeIdx;
        const btnStyle = isActive
          ? 'bg-amber-500 text-white border-amber-600 shadow-xs'
          : 'bg-white text-slate-700 border-slate-300 hover:border-amber-400 hover:bg-amber-50';
        const statusDot = bd.failedCats.length === 0
          ? '<span class="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>'
          : '<span class="w-2 h-2 rounded-full bg-rose-400 shrink-0"></span>';

        return `
          <button type="button" onclick="window.selectTransferDetailStudent(${idx})" class="px-3 py-1.5 rounded-xl border text-xs font-black transition cursor-pointer flex items-center gap-1.5 ${btnStyle}">
            ${statusDot}
            <span>${escapeHtml(st.grade || '전입생')} ${escapeHtml(st.name)}</span>
          </button>
        `;
      }).join('');

      // 3) 선택된 학생 상세 정보 패널 (교과군 × 1-1 ~ 3-2 학기별 매트릭스 표)
      const { st, bd } = cache[activeIdx];
      const cfg = getTransferAuditConfig();
      const semKeys = ['1-1', '1-2', '2-1', '2-2', '3-1', '3-2'];
      const allSubjects = Array.isArray(bd.subjList) ? bd.subjList : (Array.isArray(st.subjects) ? st.subjects : []);
      const grandTotalCredits = allSubjects.reduce((acc, it) => acc + Number(it.credit || 0), 0);

      // 부족 내역 요약 ('학생별 교과군 이수 학점 및 수강 과목 목록 (전입생 기준)'의 '부족' 열과 동일)
      const failCats = bd.catSummaries.filter(cs => cs.requiredCredits > 0 && !cs.isMet);
      const failSummaryHtml = failCats.length > 0
        ? failCats.map(cs => {
            const diffTxt = cs.isMaxRule ? `+${cs.excess} 초과` : `-${cs.deficit} 부족`;
            return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-black bg-rose-50 text-rose-800 border border-rose-200">${escapeHtml(cs.category.name)}(${cs.totalCredits}/${cs.requiredCredits} · ${diffTxt})</span>`;
          }).join(' ')
        : '<span class="px-2 py-0.5 rounded-full text-[11px] font-black bg-emerald-100 text-emerald-800 border border-emerald-200">✅ 전체 충족</span>';
      const deficitBannerHtml = `
        <div class="mb-3 p-2.5 rounded-xl border ${failCats.length > 0 ? 'border-rose-200 bg-rose-50/50' : 'border-emerald-200 bg-emerald-50/40'} flex flex-wrap items-center gap-2">
          <span class="text-[11px] font-black ${failCats.length > 0 ? 'text-rose-800' : 'text-emerald-800'} shrink-0">📌 부족 내역:</span>
          <div class="flex flex-wrap gap-1.5">${failSummaryHtml}</div>
        </div>
      `;

      // 교과군별 이수 현황 요약 뱃지
      const catSummaryStripHtml = bd.catSummaries.length === 0
        ? '<span class="text-slate-400 text-xs">교과군이 설정되지 않았습니다.</span>'
        : `<div class="flex flex-wrap gap-1.5 mb-3">
            ${bd.catSummaries.map(cs => {
              const col = STEP3_COLOR_SCHEMES[cs.category.color] || STEP3_COLOR_SCHEMES.blue;
              const reqCr = cs.requiredCredits > 0 ? `/${cs.requiredCredits}` : '';
              const diffTxt = cs.requiredCredits > 0
                ? (cs.isMet ? ' ✓' : (cs.isMaxRule ? ` (+${cs.excess})` : ` (-${cs.deficit})`))
                : '';
              return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-lg border text-[11px] font-bold ${col.badge} ${!cs.isMet ? 'ring-1 ring-rose-400' : ''}">${escapeHtml(cs.category.name)} ${cs.totalCredits}${reqCr}학점${diffTxt}</span>`;
            }).join('')}
          </div>`;

      const renderCellSubjects = (items) => {
        if (!Array.isArray(items) || items.length === 0) {
          return '<span class="text-slate-300 text-[11px]">-</span>';
        }
        return `<div class="flex flex-col gap-1 items-start text-left">
          ${items.map(it => {
            const cr = Number(it.credit || 0);
            if (it.isFutureDesignated || it.sourceType === 'futureDesignated') {
              return `<span class="inline-block px-1.5 py-0.2 rounded bg-sky-50 border border-sky-200 text-sky-800 text-[11px] font-bold leading-snug" title="향후 이수 예정 학교지정 과목">${escapeHtml(it.subject)}(${cr}·예정)</span>`;
            }
            if (it.sourceType === 'survey') {
              return `<span class="inline-block px-1.5 py-0.2 rounded bg-indigo-50 border border-indigo-200 text-indigo-700 text-[11px] font-bold leading-snug" title="수강신청 선택 과목">${escapeHtml(it.subject)}(${cr}·신청)</span>`;
            }
            return `<span class="inline-block px-1.5 py-0.2 rounded bg-slate-50 border border-slate-200 text-slate-800 text-[11px] font-semibold leading-snug">${escapeHtml(it.subject)}(${cr})</span>`;
          }).join('')}
        </div>`;
      };

      // 행 목록: 설정된 교과군별(단, 통합 국영수 규칙 제외하고 개별 교과군 중심) + 미지정 과목 행
      const matrixRows = bd.catSummaries.filter(cs => !isCombinedKorEngMathExactName(cs.category.name));
      const matrixRowsHtml = matrixRows.map(cs => {
        const col = STEP3_COLOR_SCHEMES[cs.category.color] || STEP3_COLOR_SCHEMES.blue;
        const reqCr = cs.requiredCredits > 0 ? `/${cs.requiredCredits}` : '';
        const statusTag = cs.requiredCredits > 0
          ? (cs.isMet
            ? '<span class="text-[10px] font-black text-emerald-700 bg-emerald-100 px-1.5 py-0.2 rounded">충족</span>'
            : (cs.isMaxRule
              ? `<span class="text-[10px] font-black text-rose-700 bg-rose-100 px-1.5 py-0.2 rounded">+${cs.excess}</span>`
              : `<span class="text-[10px] font-black text-rose-700 bg-rose-100 px-1.5 py-0.2 rounded">-${cs.deficit}</span>`))
          : '';

        const semCellsHtml = semKeys.map(sk => {
          const cellItems = (cs.subjects || []).filter(s => String(s.sem || '') === sk);
          return `<td class="p-2 border-r border-slate-200 align-top ${cellItems.length > 0 ? 'bg-white' : 'bg-slate-50/40 text-center'}">${renderCellSubjects(cellItems)}</td>`;
        }).join('');

        const catStatusSubHtml = cs.requiredCredits > 0
          ? (cs.isMet
            ? `<span class="text-[10px] font-bold text-emerald-700 bg-emerald-50 border border-emerald-200 px-1.5 py-0.2 rounded">${cs.totalCredits}/${cs.requiredCredits} · 충족</span>`
            : `<span class="text-[10px] font-black text-rose-700 bg-rose-50 border border-rose-200 px-1.5 py-0.2 rounded">${cs.totalCredits}/${cs.requiredCredits} · ${cs.isMaxRule ? `+${cs.excess} 초과` : `-${cs.deficit} 부족`}</span>`)
          : '';

        return `
          <tr class="border-b border-slate-200 hover:bg-slate-50/70 transition-colors">
            <td class="p-2.5 border-r border-slate-200 align-top whitespace-nowrap bg-slate-50/80">
              <div class="flex flex-col gap-1 items-start">
                <span class="px-2 py-0.5 rounded border text-[11px] font-black ${col.badge}">${escapeHtml(cs.category.name)}</span>
                ${catStatusSubHtml}
              </div>
            </td>
            ${semCellsHtml}
            <td class="p-2.5 text-center align-top whitespace-nowrap font-black text-xs ${!cs.isMet ? 'bg-rose-50/60 text-rose-700' : 'bg-slate-50/60 text-slate-800'}">
              <div>${cs.totalCredits}${reqCr}학점</div>
              ${statusTag ? `<div class="mt-0.5">${statusTag}</div>` : ''}
            </td>
          </tr>
        `;
      }).join('');

      const unmappedRowHtml = bd.unmapped.subjects.length > 0
        ? `<tr class="border-b border-slate-200 hover:bg-slate-50/70 transition-colors">
             <td class="p-2.5 border-r border-slate-200 align-top whitespace-nowrap bg-slate-50/80">
               <span class="px-2 py-0.5 rounded border text-[11px] font-black bg-slate-100 text-slate-700 border-slate-300">미지정</span>
             </td>
             ${semKeys.map(sk => {
               const cellItems = bd.unmapped.subjects.filter(s => String(s.sem || '') === sk);
               return `<td class="p-2 border-r border-slate-200 align-top ${cellItems.length > 0 ? 'bg-white' : 'bg-slate-50/40 text-center'}">${renderCellSubjects(cellItems)}</td>`;
             }).join('')}
             <td class="p-2.5 text-center align-top whitespace-nowrap font-black text-xs bg-slate-50/60 text-slate-600">
               ${bd.unmapped.totalCredits}학점
             </td>
           </tr>`
        : '';

      const semTotalsRowHtml = `
        <tr class="bg-slate-100 font-black text-slate-800 border-t-2 border-slate-300">
          <td class="p-2.5 text-center border-r border-slate-200 whitespace-nowrap text-xs">학기별 합계</td>
          ${semKeys.map(sk => {
            const semSum = allSubjects
              .filter(it => String(it.sem || '') === sk)
              .reduce((acc, it) => acc + Number(it.credit || 0), 0);
            return `<td class="p-2.5 text-center border-r border-slate-200 whitespace-nowrap text-xs ${semSum > 0 ? 'text-indigo-700' : 'text-slate-400'}">${semSum > 0 ? `${semSum}학점` : '-'}</td>`;
          }).join('')}
          <td class="p-2.5 text-center whitespace-nowrap text-xs text-indigo-800 bg-indigo-50/70">${grandTotalCredits}학점</td>
        </tr>
      `;

      panelEl.innerHTML = `
        <div class="flex flex-wrap items-center justify-between gap-2 pb-3 mb-3 border-b border-slate-200">
          <div class="flex items-center gap-2">
            <span class="px-2 py-0.5 rounded-lg text-xs font-black ${st.grade === '2학년' ? 'bg-sky-100 text-sky-800 border border-sky-300' : 'bg-purple-100 text-purple-800 border border-purple-300'}">${escapeHtml(st.grade || '전입생')}</span>
            <span class="text-sm font-black text-slate-900">${escapeHtml(st.name)}</span>
            ${st.studentIdStr ? `<span class="text-xs font-bold text-slate-500">(${escapeHtml(st.studentIdStr)})</span>` : ''}
            <span class="px-2 py-0.5 rounded-lg text-[11px] font-black bg-indigo-50 text-indigo-800 border border-indigo-200">누적 ${grandTotalCredits}학점</span>
          </div>
          <div>
            ${bd.failedCats.length === 0
              ? '<span class="px-2.5 py-1 rounded-full text-xs font-black bg-emerald-100 text-emerald-800 border border-emerald-200">✅ 전체 이수조건 충족</span>'
              : `<span class="px-2.5 py-1 rounded-full text-xs font-black bg-rose-100 text-rose-800 border border-rose-200">🚨 ${bd.failedCats.length}개 교과군 미달</span>`}
          </div>
        </div>
        ${catSummaryStripHtml}
        ${deficitBannerHtml}
        <div class="overflow-x-auto rounded-xl border border-slate-200 bg-white shadow-2xs">
          <table class="w-full text-xs border-collapse">
            <thead>
              <tr class="bg-slate-100 text-slate-700 font-black border-b border-slate-200">
                <th class="p-2.5 text-center border-r border-slate-200 w-24">교과군</th>
                <th class="p-2.5 text-center border-r border-slate-200 min-w-[115px]">1-1</th>
                <th class="p-2.5 text-center border-r border-slate-200 min-w-[115px]">1-2</th>
                <th class="p-2.5 text-center border-r border-slate-200 min-w-[115px]">2-1</th>
                <th class="p-2.5 text-center border-r border-slate-200 min-w-[115px]">2-2</th>
                <th class="p-2.5 text-center border-r border-slate-200 min-w-[115px]">3-1</th>
                <th class="p-2.5 text-center border-r border-slate-200 min-w-[115px]">3-2</th>
                <th class="p-2.5 text-center w-24">교과군 합계</th>
              </tr>
            </thead>
            <tbody>
              ${matrixRowsHtml}
              ${unmappedRowHtml}
              ${semTotalsRowHtml}
            </tbody>
          </table>
        </div>
      `;
    }
    window.renderTransferDetailStudentSection = renderTransferDetailStudentSection;

    function buildTransferCategoryExcelSheet(studentList) {
      if (!Array.isArray(studentList) || studentList.length === 0) return null;
      const cfg = getTransferAuditConfig();
      const cats = cfg.categories || [];
      if (cats.length === 0) return null;

      const header = ['학년', '학번/번호', '학생명'];
      cats.forEach(c => {
        const reqStr = Number(c.requiredCredits || 0) > 0 ? `(필수 ${c.requiredCredits})` : '';
        header.push(`${c.name} 학점${reqStr}`);
        header.push(`${c.name} 수강과목`);
      });
      header.push('미지정 학점', '미지정 과목', '교과군 기준 판정');

      const rows = [
        ['[전입생 기준] 학생별 교과군 이수 학점 및 수강 과목 목록'],
        [`출력일시: ${new Date().toLocaleString()}`],
        [],
        header
      ];

      studentList.forEach(st => {
        const bd = computeStudentTransferCategoryBreakdown(st);
        const row = [st.grade || '전입생', st.studentIdStr || '-', st.name];
        bd.catSummaries.forEach(cs => {
          row.push(cs.totalCredits);
          row.push(cs.subjects.map(s => `${s.subject}(${s.credit})`).join(', ') || '-');
        });
        row.push(bd.unmapped.totalCredits);
        row.push(bd.unmapped.subjects.map(s => `${s.subject}(${s.credit})`).join(', ') || '-');
        row.push(bd.isAllPass ? '충족' : `미달(${bd.failedCats.map(f => f.category.name).join(', ')})`);
        rows.push(row);
      });

      return XLSX.utils.aoa_to_sheet(rows);
    }
    window.buildTransferCategoryExcelSheet = buildTransferCategoryExcelSheet;

    // =========================================================================
    // [전용 모달] 교과군별 이수조건 설정 (상세 설정) 컨트롤러
    // =========================================================================

    let _scsActiveCategoryId = null;
    let _scsDraftCategories = null;

    function openStep3ConditionSettingsModal() {
      const modal = document.getElementById('step3ConditionSettingsModal');
      if (!modal) return;
      const sData = getStep3Data();
      _scsDraftCategories = JSON.parse(JSON.stringify(sData.categories || []));
      _scsDraftCategories.forEach(c => {
        c.name = normalizeTransferCategoryDisplayName(c.name);
      });
      if (_scsDraftCategories.length > 0 && !_scsDraftCategories.some(c => isCombinedKorEngMathExactName(c.name))) {
        const engIdx = _scsDraftCategories.findIndex(c => String(c.name || '').trim() === '영어');
        const combinedObj = {
          id: 'cat_kor_math_eng_' + Date.now(),
          name: '국어/영어/수학',
          color: 'purple',
          targetGrade: '전체',
          targetSemester: 'all',
          ruleType: 'max',
          minCredits: 0,
          maxCredits: 7,
          minCount: 0,
          maxCount: 7,
          exactCount: 0
        };
        if (engIdx >= 0) {
          _scsDraftCategories.splice(engIdx + 1, 0, combinedObj);
        } else {
          _scsDraftCategories.push(combinedObj);
        }
      }
      if (!_scsActiveCategoryId || !_scsDraftCategories.some(c => c.id === _scsActiveCategoryId)) {
        _scsActiveCategoryId = _scsDraftCategories.length > 0 ? _scsDraftCategories[0].id : null;
      }
      renderStep3ConditionSettingsModal();
      modal.classList.remove('hidden');
    }
    window.openStep3ConditionSettingsModal = openStep3ConditionSettingsModal;

    function closeStep3ConditionSettingsModal() {
      const modal = document.getElementById('step3ConditionSettingsModal');
      if (modal) modal.classList.add('hidden');
      _scsDraftCategories = null;
    }
    window.closeStep3ConditionSettingsModal = closeStep3ConditionSettingsModal;

    function syncScsDetailToDraft() {
      if (!Array.isArray(_scsDraftCategories) || !_scsActiveCategoryId) return;
      const cat = _scsDraftCategories.find(c => c.id === _scsActiveCategoryId);
      if (!cat) return;

      const nameEl = document.getElementById('scsDetailName');
      const gradeEl = document.getElementById('scsDetailGrade');
      const semEl = document.getElementById('scsDetailSem');
      const rtEl = document.getElementById('scsDetailRuleType');
      const minEl = document.getElementById('scsDetailMin');
      const maxEl = document.getElementById('scsDetailMax');
      const exEl = document.getElementById('scsDetailExact');

      if (nameEl && nameEl.value.trim()) cat.name = nameEl.value.trim();
      if (gradeEl) cat.targetGrade = gradeEl.value;
      if (semEl) cat.targetSemester = semEl.value;
      if (rtEl) cat.ruleType = rtEl.value;

      const minV = minEl ? (parseInt(minEl.value, 10) || 0) : 0;
      const maxV = maxEl ? (parseInt(maxEl.value, 10) || 0) : 0;
      const exV = exEl ? (parseInt(exEl.value, 10) || 0) : 0;

      cat.minCount = minV;
      cat.minCredits = minV;
      cat.maxCount = maxV;
      cat.maxCredits = maxV;
      cat.exactCount = exV;
      cat.exactCredits = exV;
    }

    function selectScsCategory(catId) {
      syncScsDetailToDraft();
      _scsActiveCategoryId = catId;
      renderStep3ConditionSettingsModal();
    }
    window.selectScsCategory = selectScsCategory;

    function selectScsDetailColor(colorKey) {
      syncScsDetailToDraft();
      const cat = (_scsDraftCategories || []).find(c => c.id === _scsActiveCategoryId);
      if (cat) {
        cat.color = colorKey;
        renderStep3ConditionSettingsModal();
      }
    }
    window.selectScsDetailColor = selectScsDetailColor;

    function updateScsDetailPreview() {
      syncScsDetailToDraft();
      const cat = (_scsDraftCategories || []).find(c => c.id === _scsActiveCategoryId);
      if (!cat) return;

      const ruleType = cat.ruleType || 'min';
      const minWrap = document.getElementById('scsDetailMinWrap');
      const maxWrap = document.getElementById('scsDetailMaxWrap');
      const exactWrap = document.getElementById('scsDetailExactWrap');
      if (minWrap) minWrap.classList.toggle('hidden', ruleType !== 'min' && ruleType !== 'range');
      if (maxWrap) maxWrap.classList.toggle('hidden', ruleType !== 'max' && ruleType !== 'range');
      if (exactWrap) exactWrap.classList.toggle('hidden', ruleType !== 'exact');

      const previewEl = document.getElementById('scsDetailRulePreview');
      if (previewEl) previewEl.textContent = formatStep3RuleDesc(cat);

      const listDescEl = document.getElementById(`scsListRuleDesc_${cat.id}`);
      if (listDescEl) listDescEl.textContent = formatStep3RuleDesc(cat);

      const listNameEl = document.getElementById(`scsListName_${cat.id}`);
      if (listNameEl) listNameEl.textContent = formatScsShortCategoryName(cat.name);
    }
    window.updateScsDetailPreview = updateScsDetailPreview;

    function formatScsShortCategoryName(name) {
      const s = String(name || '').trim();
      const norm = s.replace(/[\s·]/g, '');
      if (norm.includes('생활교양기술가정') || norm.includes('생활·교양·기술·가정'.replace(/·/g, ''))) {
        return '생활교양 등';
      }
      return s;
    }

    function renderStep3ConditionSettingsModal() {
      const sData = getStep3Data();
      if (!Array.isArray(_scsDraftCategories)) {
        _scsDraftCategories = JSON.parse(JSON.stringify(sData.categories || []));
      }
      const cats = (_scsDraftCategories || []).filter(c => !(isLifeLiberalSubCategoryName(c.name) && (c.ruleType || 'none') === 'none'));

      if (cats.length > 0 && (!_scsActiveCategoryId || !cats.some(c => c.id === _scsActiveCategoryId))) {
        _scsActiveCategoryId = cats[0].id;
      }

      const badge = document.getElementById('scsCategoryCountBadge');
      if (badge) badge.textContent = `${cats.length}개 교과군`;

      const listContainer = document.getElementById('scsCategoryListContainer');
      const detailContainer = document.getElementById('scsDetailContainer');
      if (!listContainer || !detailContainer) return;

      if (cats.length === 0) {
        listContainer.innerHTML = '<div class="col-span-full p-6 text-center text-slate-400 text-xs font-medium bg-slate-50 rounded-2xl border border-dashed border-slate-200">등록된 교과군이 없습니다. 상단의 [+ 새 교과군 추가] 버튼을 눌러 교과군을 추가해주세요.</div>';
        detailContainer.innerHTML = '<div class="p-8 text-center text-slate-400 text-xs font-medium bg-white rounded-2xl border border-dashed border-slate-200">선택된 교과군이 없습니다.</div>';
        return;
      }

      // 1. Top Panel: 교과군 목록 (1행 5열 컴팩트 카드)
      listContainer.innerHTML = cats.map(cat => {
        const col = STEP3_COLOR_SCHEMES[cat.color] || STEP3_COLOR_SCHEMES.blue;
        const isActive = cat.id === _scsActiveCategoryId;
        const cardStyle = isActive
          ? 'bg-purple-50/80 border-purple-500 ring-2 ring-purple-200 shadow-xs'
          : 'bg-white border-slate-200 hover:border-purple-300 hover:bg-slate-50';
        const displayName = formatScsShortCategoryName(cat.name);

        return `
          <button type="button" onclick="window.selectScsCategory('${cat.id}')" title="${escapeHtml(cat.name)}" class="w-full text-left px-2 py-1.5 rounded-xl border transition cursor-pointer flex items-center gap-1.5 ${cardStyle}">
            <span class="w-2.5 h-2.5 rounded-full shrink-0 ${col.dot}"></span>
            <div class="min-w-0 flex-1">
              <div id="scsListName_${cat.id}" class="text-[11px] font-black text-slate-900 truncate leading-tight">${escapeHtml(displayName)}</div>
              <div id="scsListRuleDesc_${cat.id}" class="text-[9.5px] text-slate-500 font-medium truncate leading-tight mt-0.5">${escapeHtml(formatStep3RuleDesc(cat))}</div>
            </div>
            ${isActive ? '<span class="text-[9px] font-black px-1 py-0.5 rounded bg-purple-600 text-white shrink-0 leading-none">선택</span>' : ''}
          </button>
        `;
      }).join('');

      // 2. Bottom Panel: 상세 설정
      const activeCat = cats.find(c => c.id === _scsActiveCategoryId) || cats[0];
      const activeCol = STEP3_COLOR_SCHEMES[activeCat.color] || STEP3_COLOR_SCHEMES.blue;
      const ruleType = activeCat.ruleType || 'min';
      const minVal = activeCat.minCount ?? activeCat.minCredits ?? 1;
      const maxVal = activeCat.maxCount ?? activeCat.maxCredits ?? 4;
      const exactVal = activeCat.exactCount ?? activeCat.exactCredits ?? 2;

      const colorButtons = Object.keys(STEP3_COLOR_SCHEMES).map(colorKey => {
        const scheme = STEP3_COLOR_SCHEMES[colorKey];
        const isSel = activeCat.color === colorKey;
        return `
          <button type="button" onclick="window.selectScsDetailColor('${colorKey}')" class="w-7 h-7 rounded-full flex items-center justify-center border-2 transition cursor-pointer ${scheme.dot} ${isSel ? 'border-slate-900 ring-2 ring-offset-1 ring-purple-400 scale-110' : 'border-white opacity-75 hover:opacity-100'}" title="${colorKey}">
            ${isSel ? '<span class="text-white text-[10px] font-black">✓</span>' : ''}
          </button>
        `;
      }).join('');

      detailContainer.innerHTML = `
        <div class="bg-white rounded-2xl border border-slate-200 shadow-2xs p-5 space-y-4">
          <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
            <div class="flex items-center gap-2">
              <span class="w-3.5 h-3.5 rounded-full ${activeCol.dot}"></span>
              <span class="text-sm sm:text-base font-black text-slate-900">${escapeHtml(activeCat.name)}</span>
              <span class="text-[11px] font-bold px-2 py-0.5 rounded-full ${activeCol.badge}">상세 조건 편집</span>
            </div>
            <div class="text-xs font-bold text-purple-800 bg-purple-50 px-3 py-1 rounded-xl border border-purple-200">
              📌 <span id="scsDetailRulePreview">${escapeHtml(formatStep3RuleDesc(activeCat))}</span>
            </div>
          </div>

          <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">교과군 명칭</label>
              <input type="text" id="scsDetailName" value="${escapeHtml(activeCat.name)}" oninput="window.updateScsDetailPreview()" class="w-full px-3 py-2 text-xs sm:text-sm font-bold bg-slate-50 border border-slate-300 rounded-xl outline-none focus:ring-2 focus:ring-purple-400 text-slate-900" />
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1.5">교과군 색상</label>
              <div class="flex flex-wrap items-center gap-2">${colorButtons}</div>
            </div>
          </div>

          <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">적용 대상 학년</label>
              <select id="scsDetailGrade" onchange="window.updateScsDetailPreview()" class="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl text-slate-800 outline-none focus:ring-2 focus:ring-purple-400">
                <option value="전체" ${(!activeCat.targetGrade || activeCat.targetGrade === '전체') ? 'selected' : ''}>2·3학년 전체 (합산)</option>
                <option value="2학년" ${activeCat.targetGrade === '2학년' ? 'selected' : ''}>2학년만 적용</option>
                <option value="3학년" ${activeCat.targetGrade === '3학년' ? 'selected' : ''}>3학년만 적용</option>
              </select>
            </div>
            <div>
              <label class="block text-xs font-bold text-slate-700 mb-1">적용 대상 학기</label>
              <select id="scsDetailSem" onchange="window.updateScsDetailPreview()" class="w-full px-3 py-2 text-xs font-bold bg-slate-50 border border-slate-300 rounded-xl text-slate-800 outline-none focus:ring-2 focus:ring-purple-400">
                <option value="all" ${(!activeCat.targetSemester || activeCat.targetSemester === 'all') ? 'selected' : ''}>연간 전체 (1·2학기 합산)</option>
                <option value="1" ${activeCat.targetSemester === '1' ? 'selected' : ''}>1학기만 적용</option>
                <option value="2" ${activeCat.targetSemester === '2' ? 'selected' : ''}>2학기만 적용</option>
              </select>
            </div>
          </div>

          <div class="bg-purple-50/60 border border-purple-200 rounded-2xl p-4 space-y-3">
            <div class="text-xs font-black text-purple-950">선택 개수 제한 조건</div>
            <div class="flex flex-wrap items-center gap-3">
              <select id="scsDetailRuleType" onchange="window.updateScsDetailPreview()" class="px-3 py-2 text-xs font-black bg-white border border-purple-300 rounded-xl text-purple-900 outline-none focus:ring-2 focus:ring-purple-400">
                <option value="min" ${ruleType === 'min' ? 'selected' : ''}>최소 이상</option>
                <option value="max" ${ruleType === 'max' ? 'selected' : ''}>최대 이하</option>
                <option value="range" ${ruleType === 'range' ? 'selected' : ''}>범위 (이상~이하)</option>
                <option value="exact" ${ruleType === 'exact' ? 'selected' : ''}>정확히 일치</option>
                <option value="none" ${ruleType === 'none' ? 'selected' : ''}>제한 없음</option>
              </select>

              <div id="scsDetailMinWrap" class="flex items-center gap-1.5 ${(ruleType === 'min' || ruleType === 'range') ? '' : 'hidden'}">
                <input type="number" id="scsDetailMin" min="0" max="50" value="${minVal}" oninput="window.updateScsDetailPreview()" class="w-20 px-2.5 py-2 text-center text-xs font-black border border-slate-300 rounded-xl bg-white text-indigo-700 outline-none focus:ring-2 focus:ring-purple-400" />
                <span class="text-xs font-bold text-slate-600">개 이상</span>
              </div>

              <div id="scsDetailMaxWrap" class="flex items-center gap-1.5 ${(ruleType === 'max' || ruleType === 'range') ? '' : 'hidden'}">
                <input type="number" id="scsDetailMax" min="0" max="50" value="${maxVal}" oninput="window.updateScsDetailPreview()" class="w-20 px-2.5 py-2 text-center text-xs font-black border border-slate-300 rounded-xl bg-white text-indigo-700 outline-none focus:ring-2 focus:ring-purple-400" />
                <span class="text-xs font-bold text-slate-600">개 이하</span>
              </div>

              <div id="scsDetailExactWrap" class="flex items-center gap-1.5 ${ruleType === 'exact' ? '' : 'hidden'}">
                <input type="number" id="scsDetailExact" min="0" max="50" value="${exactVal}" oninput="window.updateScsDetailPreview()" class="w-20 px-2.5 py-2 text-center text-xs font-black border border-slate-300 rounded-xl bg-white text-indigo-700 outline-none focus:ring-2 focus:ring-purple-400" />
                <span class="text-xs font-bold text-slate-600">개 일치</span>
              </div>
            </div>
          </div>
        </div>
      `;
    }
    window.renderStep3ConditionSettingsModal = renderStep3ConditionSettingsModal;

    function resetStep3ConditionSettingsToDefaults() {
      if (!confirm('교과군별 이수조건을 기본값으로 복원하시겠습니까?\n(기존 과목 배정 정보는 그대로 유지됩니다.)')) return;
      if (!Array.isArray(_scsDraftCategories)) _scsDraftCategories = [];
      applyDefaultRulesToCategories(_scsDraftCategories);
      if (_scsDraftCategories.length > 0 && (!_scsActiveCategoryId || !_scsDraftCategories.some(c => c.id === _scsActiveCategoryId))) {
        _scsActiveCategoryId = _scsDraftCategories[0].id;
      }
      renderStep3ConditionSettingsModal();
    }
    window.resetStep3ConditionSettingsToDefaults = resetStep3ConditionSettingsToDefaults;

    function saveStep3ConditionSettingsFromModal() {
      syncScsDetailToDraft();
      const sData = getStep3Data();
      if (Array.isArray(_scsDraftCategories)) {
        sData.categories = JSON.parse(JSON.stringify(_scsDraftCategories));
      }

      saveStep3Data(sData);
      if (typeof renderStep3UI === 'function') renderStep3UI();
      if (typeof renderScmModal === 'function') renderScmModal();
      closeStep3ConditionSettingsModal();
      alert('✅ 교과군별 이수조건이 저장되었습니다.');
    }
    window.saveStep3ConditionSettingsFromModal = saveStep3ConditionSettingsFromModal;