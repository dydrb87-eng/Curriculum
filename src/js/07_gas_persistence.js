    // CRITERIA ACADEMIC YEAR (상위: 기준 학년도) HANDLERS
    // ==========================================

    window.switchAcademicYearGroup = function(targetAcadYear) {
      if (!targetAcadYear || targetAcadYear === MultiState.activeAcademicYear) return;

      // 1. 현재 학년도의 작업 내용(AppState)을 MultiState.data에 먼저 동기화
      if (MultiState.activeGrade !== '전체') {
        syncCurrentToMulti();
      }

      // 2. 현재 학년도의 날짜 목록(yearsList)을 datesByAcademicYear에 보존
      const prevAY = MultiState.activeAcademicYear;
      if (prevAY) {
        if (!MultiState.datesByAcademicYear) MultiState.datesByAcademicYear = {};
        MultiState.datesByAcademicYear[prevAY] = [...MultiState.yearsList];
      }

      // 3. 대상 학년도로 전환
      MultiState.activeAcademicYear = targetAcadYear;

      // 4. 대상 학년도의 날짜 목록 로드
      if (!MultiState.datesByAcademicYear) MultiState.datesByAcademicYear = {};
      if (!MultiState.datesByAcademicYear[targetAcadYear] || MultiState.datesByAcademicYear[targetAcadYear].length === 0) {
        const baseDate = targetAcadYear.replace(/[^0-9]/g, '') + '.10.11.';
        MultiState.datesByAcademicYear[targetAcadYear] = [baseDate];
      }

      MultiState.yearsList = [...MultiState.datesByAcademicYear[targetAcadYear]];
      const targetDate = MultiState.yearsList[MultiState.yearsList.length - 1];

      // 5. 대상 학년도의 첫 번째 날짜 컨텍스트로 전환 (shouldSave=false: 이미 1단계에서 저장 완료됨)
      switchAcademicContext(targetDate, MultiState.activeGrade, false);
      saveAllState();
      renderYearGradeNav();
    };

    window.handleAddAcademicYearGroup = function() {
      // 기존에 존재하는 학년도들 중 최대 연도 + 1년 자동 계산 (예: 2027학년도 -> 2028학년도)
      const existingNumeric = (MultiState.academicYearsList || [])
        .map(y => parseInt(String(y).replace(/[^0-9]/g, ''), 10))
        .filter(n => !isNaN(n) && n > 2000);
      const maxYear = existingNumeric.length > 0 ? Math.max(...existingNumeric) : new Date().getFullYear();
      const suggestYear = String(maxYear + 1) + '학년도';

      const input = prompt('추가할 새 기준 학년도를 입력하세요:\n(예: 2028학년도, 2027학년도 등)', suggestYear);
      if (!input) return;
      const acadYear = input.trim();
      if (!acadYear) return;

      if (!MultiState.academicYearsList) MultiState.academicYearsList = ['2027학년도'];
      if (MultiState.academicYearsList.includes(acadYear)) {
        alert(`이미 존재하는 기준 학년도입니다: ${acadYear}`);
        return;
      }

      // 현재 학년도 날짜 목록 및 상태 먼저 동기화
      if (MultiState.activeGrade !== '전체') {
        syncCurrentToMulti();
      }
      const prevAcadYear = MultiState.activeAcademicYear;
      if (prevAcadYear) {
        if (!MultiState.datesByAcademicYear) MultiState.datesByAcademicYear = {};
        MultiState.datesByAcademicYear[prevAcadYear] = [...MultiState.yearsList];
      }

      MultiState.academicYearsList.push(acadYear);
      if (!MultiState.datesByAcademicYear) MultiState.datesByAcademicYear = {};
      const baseDate = acadYear.replace(/[^0-9]/g, '') + '.10.11.';
      MultiState.datesByAcademicYear[acadYear] = [baseDate];

      // 새 학년도의 첫 날짜 기본 데이터 객체 초기화 (완전 격리 구조)
      const newAcadData = getAcadData(acadYear);
      if (!newAcadData[baseDate]) {
        newAcadData[baseDate] = {
          '2학년': createEmptyGradeState('2학년'),
          '3학년': createEmptyGradeState('3학년'),
          '전체': { curriculum: [], lastUpdated: null }
        };
      }

      // 이전 학년도의 기초데이터 복사 여부 안내
      const prevCurr = (MultiState.curriculumByAcademicYear && MultiState.curriculumByAcademicYear[prevAcadYear]) || [];

      if (!MultiState.curriculumByAcademicYear) MultiState.curriculumByAcademicYear = {};
      if (prevCurr && prevCurr.length > 0) {
        if (confirm(`💡 새 기준 학년도 [${acadYear}] 생성 안내:\n\n이전 학년도 [${prevAcadYear}]의 교육과정 기초데이터(${prevCurr.length}개 과목 및 배정 교사)를 복사해 오시겠습니까?\n\n- [확인]: 이전 학년도 편제표 및 교사 배정을 그대로 가져와 시작\n- [취소]: 빈 편제표로 시작`)) {
          MultiState.curriculumByAcademicYear[acadYear] = JSON.parse(JSON.stringify(prevCurr));
        } else {
          MultiState.curriculumByAcademicYear[acadYear] = [];
        }
      } else {
        MultiState.curriculumByAcademicYear[acadYear] = [];
      }

      window.switchAcademicYearGroup(acadYear);
    };

    window.handleEditAcademicYearGroup = function(oldAcadYear, event) {
      if (event) event.stopPropagation();
      const input = prompt(`[${oldAcadYear}]의 이름을 수정하세요:`, oldAcadYear);
      if (!input) return;
      const newAcadYear = input.trim();
      if (!newAcadYear || newAcadYear === oldAcadYear) return;

      if (MultiState.academicYearsList.includes(newAcadYear)) {
        alert(`이미 존재하는 학년도 이름입니다: ${newAcadYear}`);
        return;
      }

      MultiState.academicYearsList = MultiState.academicYearsList.map(y => y === oldAcadYear ? newAcadYear : y);
      if (MultiState.datesByAcademicYear && MultiState.datesByAcademicYear[oldAcadYear]) {
        MultiState.datesByAcademicYear[newAcadYear] = MultiState.datesByAcademicYear[oldAcadYear];
        delete MultiState.datesByAcademicYear[oldAcadYear];
      }
      if (MultiState.curriculumByAcademicYear && MultiState.curriculumByAcademicYear[oldAcadYear]) {
        MultiState.curriculumByAcademicYear[newAcadYear] = MultiState.curriculumByAcademicYear[oldAcadYear];
        delete MultiState.curriculumByAcademicYear[oldAcadYear];
      }
      if (MultiState.data && MultiState.data[oldAcadYear]) {
        MultiState.data[newAcadYear] = MultiState.data[oldAcadYear];
        delete MultiState.data[oldAcadYear];
      }
      if (MultiState.activeAcademicYear === oldAcadYear) {
        MultiState.activeAcademicYear = newAcadYear;
      }

      saveAllState();
      renderYearGradeNav();
      alert(`✅ 기준 학년도 이름이 [${newAcadYear}](으)로 변경되었습니다.`);
    };

    window.handleDeleteAcademicYearGroup = function(acadYear, event) {
      if (event) event.stopPropagation();
      if (MultiState.academicYearsList.length <= 1) {
        alert('최소 1개의 기준 학년도는 유지되어야 하므로 삭제할 수 없습니다.');
        return;
      }
      if (!confirm(`[${acadYear}] 기준 학년도와 해당 학년도 하위의 모든 날짜 탭 및 데이터가 완전히 삭제됩니다.\n정말 삭제하시겠습니까?`)) return;

      MultiState.academicYearsList = MultiState.academicYearsList.filter(y => y !== acadYear);
      delete MultiState.datesByAcademicYear[acadYear];
      delete MultiState.curriculumByAcademicYear[acadYear];
      if (MultiState.data) delete MultiState.data[acadYear];

      if (MultiState.activeAcademicYear === acadYear) {
        window.switchAcademicYearGroup(MultiState.academicYearsList[0]);
      } else {
        saveAllState();
        renderYearGradeNav();
      }
    };

    // ==========================================
    // DATE REVISION INFO & AUTO-DIFF UTILITIES
    // ==========================================

    function parseDateRevisionInfo(dateStr) {
      if (!dateStr) return { raw: '', tag: '일반', num: 0, cleanDate: '', isRevision: false };
      const str = String(dateStr).trim();
      
      // 1. Bracket tag: [1차], [2차], [3차], [최종], [일반], etc.
      const mBracket = str.match(/^\[(.*?)\]\s*(.*)$/);
      if (mBracket) {
        const rawTag = mBracket[1].trim();
        const cleanDate = mBracket[2].trim() || rawTag;
        const numMatch = rawTag.match(/([0-9]+)차/);
        const num = rawTag === '최종' ? 999 : (numMatch ? parseInt(numMatch[1], 10) : 0);
        return {
          raw: str,
          tag: rawTag,
          num,
          cleanDate,
          isRevision: rawTag !== '일반'
        };
      }

      // 2. Prefix without brackets: e.g. "1차 2026.10.11", "최종 2026.11.01", "일반 2026.10.11"
      const mPrefix = str.match(/^(일반|[0-9]+차|최종)\s+(.*)$/);
      if (mPrefix) {
        const rawTag = mPrefix[1].trim();
        const cleanDate = mPrefix[2].trim();
        const numMatch = rawTag.match(/([0-9]+)차/);
        const num = rawTag === '최종' ? 999 : (numMatch ? parseInt(numMatch[1], 10) : 0);
        return {
          raw: str,
          tag: rawTag,
          num,
          cleanDate,
          isRevision: rawTag !== '일반'
        };
      }

      // 3. Plain date
      return {
        raw: str,
        tag: '일반',
        num: 0,
        cleanDate: str,
        isRevision: false
      };
    }
    window.parseDateRevisionInfo = parseDateRevisionInfo;

    function getRevisionBadgeHtml(tag, isTabActive = false) {
      if (!tag) return '';
      let badgeClasses = '';
      if (isTabActive) {
        if (tag.includes('최종')) {
          badgeClasses = 'bg-emerald-400 text-emerald-950 font-black';
        } else if (tag.includes('1차')) {
          badgeClasses = 'bg-sky-200 text-sky-950 font-black';
        } else if (tag.includes('2차')) {
          badgeClasses = 'bg-indigo-200 text-indigo-950 font-black';
        } else if (tag.includes('3차')) {
          badgeClasses = 'bg-amber-200 text-amber-950 font-black';
        } else if (tag.includes('일반')) {
          badgeClasses = 'bg-white/80 text-blue-900 font-extrabold';
        } else {
          badgeClasses = 'bg-purple-200 text-purple-950 font-black';
        }
      } else {
        if (tag.includes('최종')) {
          badgeClasses = 'bg-emerald-100 text-emerald-800 border border-emerald-300 font-bold';
        } else if (tag.includes('1차')) {
          badgeClasses = 'bg-sky-100 text-sky-800 border border-sky-300 font-bold';
        } else if (tag.includes('2차')) {
          badgeClasses = 'bg-indigo-100 text-indigo-800 border border-indigo-300 font-bold';
        } else if (tag.includes('3차')) {
          badgeClasses = 'bg-amber-100 text-amber-900 border border-amber-300 font-bold';
        } else if (tag.includes('일반')) {
          badgeClasses = 'bg-slate-100 text-slate-600 border border-slate-300 font-medium';
        } else {
          badgeClasses = 'bg-purple-100 text-purple-800 border border-purple-300 font-bold';
        }
      }
      return `<span class="text-[10px] px-1.5 py-0.2 rounded-md shadow-2xs whitespace-nowrap ${badgeClasses}">[${tag}]</span>`;
    }
    window.getRevisionBadgeHtml = getRevisionBadgeHtml;

    function computeStudentRevisionDiffs(activeDate, grade) {
      if (!activeDate || !grade || grade === '전체') {
        return { revisionColumns: [], studentDiffMap: new Map() };
      }

      const acadYear = MultiState?.activeAcademicYear || '2027학년도';
      const datesList = (MultiState?.datesByAcademicYear && MultiState.datesByAcademicYear[acadYear]) || MultiState?.yearsList || [];
      const curIdx = datesList.indexOf(activeDate);
      if (curIdx < 0) {
        return { revisionColumns: [], studentDiffMap: new Map() };
      }

      const acadData = (typeof getAcadData === 'function') ? getAcadData() : (MultiState?.data?.[acadYear] || {});

      // 1. 기준 날짜 탭 순서상 현재 탭까지의 모든 회차 변동 스텝 수집
      const revisionSteps = [];
      for (let i = 1; i <= curIdx; i++) {
        const prevDate = datesList[i - 1];
        const targetDate = datesList[i];
        const targetRev = parseDateRevisionInfo(targetDate);
        
        let roundLabel = targetRev.tag;
        if (roundLabel === '일반') {
          roundLabel = `${i}차`;
        }
        const colLabel = `[${roundLabel} 변경 내역]`;
        const colId = `rev_${i}_${targetDate}`;

        revisionSteps.push({
          colId,
          colLabel,
          roundTag: roundLabel,
          targetDate,
          prevDate,
          stepIndex: i
        });
      }

      if (revisionSteps.length === 0) {
        return { revisionColumns: [], studentDiffMap: new Map() };
      }

      // 최신 회차를 왼쪽에 두기 (방식 A + 역순 배치)
      const revisionColumns = [...revisionSteps].reverse();

      const activeStudents = acadData[activeDate]?.[grade]?.students || [];
      const studentDiffMap = new Map();

      function getStudentKey(st) {
        if (!st) return '';
        const c = String(st.classNum || '').replace(/[^0-9]/g, '');
        const num = String(st.studentNum || '').replace(/[^0-9]/g, '');
        const name = String(st.name || '').trim();
        return `${c}_${num}_${name}`;
      }

      function compareChoices(prevArr = [], currArr = []) {
        const norm = s => String(s || '').replace(/\s+/g, '').replace(/[\*★☆]/g, '').toLowerCase();
        const prevNorms = prevArr.map(norm);
        const currNorms = currArr.map(norm);

        const canceled = prevArr.filter(p => !currNorms.includes(norm(p)));
        const added = currArr.filter(c => !prevNorms.includes(norm(c)));

        if (canceled.length === 0 && added.length === 0) {
          return null;
        }

        if (canceled.length === 1 && added.length === 1) {
          return `${canceled[0]} ➔ ${added[0]}`;
        }
        if (canceled.length === added.length && canceled.length > 1) {
          return canceled.map((c, idx) => `${c} ➔ ${added[idx]}`).join(', ');
        }
        
        const parts = [];
        if (canceled.length > 0) parts.push(`${canceled.join(', ')} 취소`);
        if (added.length > 0) parts.push(`${added.join(', ')} 추가`);
        return parts.join(' ➔ ');
      }

      activeStudents.forEach(st => {
        const stKey = getStudentKey(st);
        const diffsByCol = {};

        revisionSteps.forEach(rev => {
          const prevStudents = acadData[rev.prevDate]?.[grade]?.students || [];
          const targetStudents = acadData[rev.targetDate]?.[grade]?.students || [];

          const pSt = prevStudents.find(s => getStudentKey(s) === stKey);
          const tSt = targetStudents.find(s => getStudentKey(s) === stKey);

          if (!tSt) {
            diffsByCol[rev.colId] = '-';
            return;
          }
          if (!pSt) {
            diffsByCol[rev.colId] = '신규 추가';
            return;
          }

          const sem1Diff = compareChoices(pSt.sem1 || [], tSt.sem1 || []);
          const sem2Diff = compareChoices(pSt.sem2 || [], tSt.sem2 || []);

          if (!sem1Diff && !sem2Diff) {
            diffsByCol[rev.colId] = '-';
          } else {
            const diffParts = [];
            if (sem1Diff) diffParts.push(`[1학기] ${sem1Diff}`);
            if (sem2Diff) diffParts.push(`[2학기] ${sem2Diff}`);
            diffsByCol[rev.colId] = diffParts.join(' | ');
          }
        });

        studentDiffMap.set(stKey, diffsByCol);
        if (st.id) studentDiffMap.set(st.id, diffsByCol);
      });

      return { revisionColumns, studentDiffMap };
    }
    window.computeStudentRevisionDiffs = computeStudentRevisionDiffs;

function renderYearGradeNav() {
  try {
      const yearContainer = document.getElementById('academicYearTabs');
      const gradeContainer = document.getElementById('academicGradeTabs');
      const semesterContainer = document.getElementById('academicSemesterTabs');
      const stepContainer = document.getElementById('academicStepTabs');
      const gradeNavWrapper = document.getElementById('academicGradeNavWrapper');
      const semesterNavWrapper = document.getElementById('academicSemesterNavWrapper');
      const stepNavWrapper = document.getElementById('academicStepNavWrapper');
      const currentWorkText = document.getElementById('currentWorkText');

      // State Fallback & Auto-Recovery
      if (typeof MultiState === 'undefined' || !MultiState) {
        console.warn('[Auto-Recovery] MultiState is undefined in renderYearGradeNav, restoring fallback.');
        window.MultiState = {
          academicYearsList: ['2027학년도'],
          activeAcademicYear: '2027학년도',
          datesByAcademicYear: { '2027학년도': ['2027.10.11.'] },
          curriculumByAcademicYear: { '2027학년도': [] },
          yearsList: ['2027.10.11.'],
          activeYear: '2027.10.11.',
          activeGrade: '2학년',
          activeStep: 1,
          data: {}
        };
      }
      if (!Array.isArray(MultiState.academicYearsList) || MultiState.academicYearsList.length === 0) {
        MultiState.academicYearsList = ['2027학년도'];
      }
      if (!MultiState.activeAcademicYear) {
        MultiState.activeAcademicYear = MultiState.academicYearsList[0];
      }
      if (!MultiState.datesByAcademicYear) MultiState.datesByAcademicYear = {};
      if (!Array.isArray(MultiState.datesByAcademicYear[MultiState.activeAcademicYear]) || MultiState.datesByAcademicYear[MultiState.activeAcademicYear].length === 0) {
        MultiState.datesByAcademicYear[MultiState.activeAcademicYear] = ['2027.10.11.'];
      }
      if (!Array.isArray(MultiState.yearsList) || MultiState.yearsList.length === 0) {
        MultiState.yearsList = [...MultiState.datesByAcademicYear[MultiState.activeAcademicYear]];
      }
      if (!MultiState.activeYear) {
        MultiState.activeYear = MultiState.yearsList[MultiState.yearsList.length - 1];
      }
      if (!MultiState.activeGrade) {
        MultiState.activeGrade = '2학년';
      }

      const isAllGrades = MultiState.activeGrade === '전체';
      const curStep = MultiState.activeStep || 1;
      const isStep3Mode = !isAllGrades && curStep === 3;
      const isLockedMode = isAllGrades || isStep3Mode;
      const curSem = (typeof AppState !== 'undefined' && AppState && AppState.currentSemester) || 1;

      if (currentWorkText) {
        try {
          if (isAllGrades) {
            currentWorkText.textContent = `${MultiState.activeYear} 전체 (전학년 교육과정 및 교사 시수)`;
          } else if (isStep3Mode) {
            currentWorkText.textContent = `${MultiState.activeYear} · 3단계: 이수 검증 · ${MultiState.activeGrade}`;
          } else {
            currentWorkText.textContent = `${MultiState.activeYear} · ${curStep === 2 ? '2단계: 그룹핑' : '1단계: 매트릭스'} · ${MultiState.activeGrade} · ${curSem}학기`;
          }
        } catch (e) {
          console.warn('Error updating currentWorkText:', e);
        }
      }

      // 0. Render Academic Year Group Tabs (상위 기준 학년도)
      try {
        const acadGroupContainer = document.getElementById('academicYearGroupTabs');
        if (acadGroupContainer) {
          acadGroupContainer.innerHTML = MultiState.academicYearsList.map(ay => {
            const isAct = (ay === MultiState.activeAcademicYear);
            return `
              <div class="inline-flex items-center rounded-lg transition-all h-[26px] ${
                isAct 
                  ? 'bg-indigo-600 text-white shadow-xs font-bold ring-2 ring-indigo-400/40' 
                  : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-300 shadow-2xs font-medium'
              }">
                <button type="button" 
                        onclick="window.switchAcademicYearGroup('${ay}')"
                        class="px-2.5 py-0.5 text-xs flex items-center gap-1 focus:outline-hidden cursor-pointer"
                        title="${ay} 교육과정으로 전환">
                  <span>${ay}</span>
                </button>
                <button type="button" 
                        onclick="window.handleEditAcademicYearGroup('${ay}', event)"
                        class="px-1 py-0.5 text-[10px] opacity-70 hover:opacity-100 ${isAct ? 'hover:text-amber-200' : 'hover:text-indigo-600'} transition cursor-pointer"
                        title="${ay} 이름 수정">
                  ✏️
                </button>
                ${MultiState.academicYearsList.length > 1 ? `
                  <button type="button" 
                          onclick="window.handleDeleteAcademicYearGroup('${ay}', event)"
                          class="pr-1.5 pl-0.5 py-0.5 text-[10px] opacity-60 hover:opacity-100 ${isAct ? 'hover:text-rose-200' : 'hover:text-rose-600'} transition cursor-pointer"
                          title="${ay} 삭제">
                    ✕
                  </button>
                ` : ''}
              </div>
            `;
          }).join('');
        }
      } catch (err0) {
        console.error('Error rendering academicYearGroupTabs:', err0);
      }

      // 1. Render Reference Date Dropdown (하위 기준 날짜)
      try {
        if (yearContainer) {
          const acadData = (typeof getAcadData === 'function') ? getAcadData() : {};
          const esc = (v) => (typeof escapeHtml === 'function') ? escapeHtml(v) : String(v);

          // 가장 최신 기준 날짜 판별 (날짜 내림차순, 동일 날짜면 목록 뒤쪽 우선)
          let latestY = MultiState.yearsList[MultiState.yearsList.length - 1] || '';
          let bestScore = -1;
          MultiState.yearsList.forEach((y, idx) => {
            const revInfo = parseDateRevisionInfo(y);
            const digits = String(revInfo.cleanDate || y).replace(/[^0-9]/g, '');
            const dateNum = digits.length >= 8 ? parseInt(digits.slice(0, 8), 10) : (digits.length > 0 ? parseInt(digits, 10) : 0);
            const score = dateNum * 1000 + idx;
            if (score >= bestScore) {
              bestScore = score;
              latestY = y;
            }
          });

          const optionsHtml = MultiState.yearsList.map(y => {
            const isActive = y === MultiState.activeYear;
            const isLatest = y === latestY;
            const yData = acadData[y] || {};
            let totalStudents = 0;
            ['2학년', '3학년'].forEach(g => {
              if (yData[g] && yData[g].students) {
                totalStudents += yData[g].students.length;
              }
            });
            const revInfo = parseDateRevisionInfo(y);
            const displayTitle = revInfo.cleanDate || y;
            const tagPrefix = revInfo.tag ? `[${revInfo.tag}] ` : '';
            return `<option value="${esc(y)}" ${isActive ? 'selected' : ''}>${esc(tagPrefix + displayTitle)} (${totalStudents}명)</option>`;
          }).join('');

          const activeY = MultiState.activeYear || MultiState.yearsList[MultiState.yearsList.length - 1] || '';
          const isActiveLatest = activeY === latestY;
          const escapedActiveY = activeY.replace(/\\/g, '\\\\').replace(/'/g, "\\'");

          yearContainer.innerHTML = `
            <div class="inline-flex items-center gap-1">
              <select id="academicYearSelect"
                      onchange="window.switchAcademicContext(this.value, MultiState.activeGrade)"
                      class="h-[28px] px-2.5 py-0.5 text-xs font-bold rounded-lg bg-blue-50 text-blue-900 border border-blue-300 shadow-2xs outline-none focus:ring-2 focus:ring-blue-400 cursor-pointer max-w-[240px]">
                ${optionsHtml}
              </select>
              ${isActiveLatest ? '<span class="px-2 py-0.5 rounded-full text-[10px] font-black bg-rose-500 text-white border border-rose-600 shadow-xs shrink-0 select-none">최신</span>' : ''}
              <button type="button"
                      onclick="window.handleEditAcademicYear('${escapedActiveY}', event)"
                      class="px-1.5 py-1 text-[11px] text-slate-500 hover:text-blue-600 hover:bg-blue-50 rounded-lg border border-transparent hover:border-blue-200 transition cursor-pointer h-[28px]"
                      title="${esc(activeY)} 이름 수정">
                ✏️
              </button>
              ${MultiState.yearsList.length > 1 ? `
                <button type="button"
                        onclick="window.handleDeleteAcademicYear('${escapedActiveY}', event)"
                        class="px-1.5 py-1 text-xs text-slate-500 hover:text-rose-600 hover:bg-rose-50 rounded-lg border border-transparent hover:border-rose-200 transition cursor-pointer h-[28px]"
                        title="${esc(activeY)} 및 해당 데이터 삭제">
                  ✕
                </button>
              ` : ''}
            </div>
          `;
        }
      } catch (err1) {
        console.error('Error rendering academicYearTabs:', err1);
      }

      // 2. Render Grade Tabs (2학년 / 3학년 2행) - 항상 클릭 가능하며, 클릭 시 1·2학기 및 1·2단계가 다시 활성화됨
      try {
        if (gradeNavWrapper) {
          gradeNavWrapper.classList.remove('opacity-40', 'pointer-events-none', 'select-none', 'cursor-not-allowed');
          gradeNavWrapper.title = '';
        }

        if (gradeContainer) {
          const acadData = (typeof getAcadData === 'function') ? getAcadData() : {};
          const yData = acadData[MultiState.activeYear] || {};

          gradeContainer.innerHTML = ['2학년', '3학년'].map(g => {
            const isActive = !isAllGrades && !isStep3Mode && (g === MultiState.activeGrade);
            const gData = yData[g] || {};
            const count = (gData.students && Array.isArray(gData.students)) ? gData.students.length : 0;
            const hasPrior = (gData.priorData && gData.priorData.students && gData.priorData.students.length > 0);
            const priorCount = hasPrior ? gData.priorData.students.length : 0;

            let modCount = 0;
            if (gData.students && Array.isArray(gData.students) && typeof isStudentChoicesModified === 'function') {
              modCount = gData.students.filter(st => isStudentChoicesModified(st, 1) || isStudentChoicesModified(st, 2)).length;
            }

            const countBadgeText = hasPrior ? `${count}명/${priorCount}명` : `${count}명`;

            return `
              <button type="button" 
                      onclick="window.selectGradeTabFromNav('${MultiState.activeYear}', '${g}')"
                      class="px-2.5 py-1 rounded-lg text-xs font-black flex items-center justify-between gap-1.5 transition cursor-pointer select-none h-[26px] ${
                        isActive 
                          ? 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white shadow-xs ring-2 ring-indigo-400' 
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold'
                      }"
                      title="${isLockedMode ? `클릭 시 ${g} 1·2단계 및 1·2학기 메뉴가 활성화됩니다` : `${MultiState.activeYear}학년도 ${g}`}">
                <span class="whitespace-nowrap">${g}</span>
                <span class="text-[10px] px-1.5 py-0.2 rounded-full font-bold whitespace-nowrap ${
                  isActive ? 'bg-white text-indigo-700 shadow-2xs' : 'bg-slate-200 text-slate-600'
                }">
                  ${countBadgeText}
                </span>
                ${hasPrior ? `
                  <span class="text-[10px] px-1 py-0.2 rounded font-bold whitespace-nowrap ${
                    isActive ? 'bg-emerald-400 text-slate-900 shadow-2xs' : 'bg-emerald-100 text-emerald-800'
                  }" title="사전 등록학생 명부 ${priorCount}명 등록 완료">
                    ✓
                  </span>
                ` : ''}
              </button>
            `;
          }).join('');
        }
      } catch (err2) {
        console.error('Error rendering academicGradeTabs:', err2);
      }

      // 3. Render Semester Tabs (1학기 / 2학기 2행) - 잠금 상태 완벽 적용!
      try {
        if (semesterNavWrapper) {
          if (isLockedMode) {
            semesterNavWrapper.classList.add('opacity-40', 'pointer-events-none', 'select-none', 'cursor-not-allowed');
            semesterNavWrapper.title = isStep3Mode 
              ? '이수과목 검증 모드에서는 학기 및 1·2단계가 비활성화(잠금)됩니다.' 
              : '전체(교원 수급 종합) 모드에서는 학기 및 단계가 비활성화됩니다.';
          } else {
            semesterNavWrapper.classList.remove('opacity-40', 'pointer-events-none', 'select-none', 'cursor-not-allowed');
            semesterNavWrapper.title = '';
          }
        }

        if (semesterContainer) {
          semesterContainer.innerHTML = [1, 2].map(sem => {
            const isActive = !isLockedMode && curSem === sem;
            
            let semModCount = 0;
            if (!isLockedMode && typeof AppState !== 'undefined' && AppState && AppState.students && Array.isArray(AppState.students) && typeof isStudentChoicesModified === 'function') {
              semModCount = AppState.students.filter(st => isStudentChoicesModified(st, sem)).length;
            }

            return `
              <button type="button" 
                      onclick="window.switchSemester(${sem})"
                      ${isLockedMode ? 'disabled' : ''}
                      class="px-3 py-1 rounded-lg text-xs font-black flex items-center justify-between gap-1.5 transition cursor-pointer select-none ${
                        isActive
                          ? 'bg-gradient-to-r from-sky-600 to-blue-600 text-white shadow-xs ring-2 ring-sky-400'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold'
                      }"
                      title="${sem}학기 선택 및 작업 전환">
                <span class="whitespace-nowrap">${sem}학기</span>
                ${semModCount > 0 ? `
                  <span class="text-[10px] px-1.5 py-0.2 rounded-full font-extrabold whitespace-nowrap ${
                    isActive ? 'bg-amber-300 text-amber-950 shadow-2xs' : 'bg-amber-100 text-amber-900 border border-amber-300'
                  }" title="${sem}학기 수정 ${semModCount}건">
                    수정 ${semModCount}
                  </span>
                ` : ''}
              </button>
            `;
          }).join('');
        }
      } catch (err3) {
        console.error('Error rendering academicSemesterTabs:', err3);
      }

      // 2. Render Step Tabs (대안 1: 단계 ➔ 학년 ➔ 학기) - 언제든 즉시 1·2단계로 전환 가능
      try {
        if (stepNavWrapper) {
          stepNavWrapper.classList.remove('opacity-40', 'pointer-events-none', 'select-none', 'cursor-not-allowed');
          stepNavWrapper.title = '';
        }

        if (stepContainer) {
          stepContainer.innerHTML = [
            { step: 1, label: '1단계', desc: '선택 매트릭스' },
            { step: 2, label: '2단계', desc: '그룹핑 & 시간표' }
          ].map(item => {
            const isActive = !isLockedMode && curStep === item.step;
            
            let badgeHtml = '';
            if (!isLockedMode && typeof AppState !== 'undefined' && AppState) {
              if (item.step === 1) {
                const modCount = (AppState.students && Array.isArray(AppState.students) && typeof isStudentChoicesModified === 'function')
                  ? AppState.students.filter(st => isStudentChoicesModified(st, curSem)).length
                  : 0;
                if (modCount > 0) {
                  badgeHtml = `<span class="text-[10px] px-1.5 py-0.2 rounded-full font-extrabold whitespace-nowrap ${
                    isActive ? 'bg-amber-300 text-amber-950 shadow-2xs' : 'bg-amber-100 text-amber-900 border border-amber-300'
                  }">수정 ${modCount}</span>`;
                }
              } else if (item.step === 2) {
                if (AppState.currentPlan) {
                  if (typeof window.analyzeGroupConflicts === 'function' && Array.isArray(AppState.currentPlan.groups) && Array.isArray(AppState.students)) {
                    const liveAnalysis = window.analyzeGroupConflicts(AppState.currentPlan);
                    AppState.currentPlan.conflictCount = liveAnalysis.conflictStudentCount;
                    AppState.currentPlan.conflicts = liveAnalysis.conflictDetails;
                  }
                  const conflicts = AppState.currentPlan.conflictCount || 0;
                  badgeHtml = `<span class="text-[10px] px-1.5 py-0.2 rounded-full font-extrabold whitespace-nowrap ${
                    conflicts === 0 
                      ? (isActive ? 'bg-emerald-300 text-emerald-950 shadow-2xs' : 'bg-emerald-100 text-emerald-800')
                      : (isActive ? 'bg-rose-300 text-rose-950 shadow-2xs' : 'bg-rose-100 text-rose-800')
                  }">${conflicts === 0 ? '충돌 0명' : `충돌 ${conflicts}명`}</span>`;
                }
              }
            }

            return `
              <button type="button" 
                      onclick="window.switchStepView(${item.step})"
                      class="px-2.5 py-1 rounded-lg text-xs font-black flex items-center justify-between gap-1.5 transition cursor-pointer select-none h-[26px] ${
                        isActive
                          ? 'bg-gradient-to-r from-blue-600 to-indigo-700 text-white shadow-xs ring-2 ring-blue-400'
                          : 'bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold'
                      }"
                      title="${item.label}: ${item.desc} 화면으로 전환">
                <div class="flex items-center gap-1 whitespace-nowrap">
                  <span>${item.label}</span>
                  <span class="text-[11px] font-semibold opacity-85">(${item.desc})</span>
                </div>
                ${badgeHtml}
              </button>
            `;
          }).join('');
        }
      } catch (err4) {
        console.error('Error rendering academicStepTabs:', err4);
      }

      // 5. Render Common Nav Area (공통 바깥 테두리: 위=3단계 교과군 선택조건 검증 / 아래=전체 시수종합)
      try {
        const commonTabsContainer = document.getElementById('academicCommonTabs');
        if (commonTabsContainer) {
          const isStep3Active = !isAllGrades && (MultiState.activeStep === 3);
          const isAllActive = isAllGrades;

          // 3단계 위반 요약 뱃지
          let step3BadgeHtml = '';
          const vSummary = (typeof getStep3ValidationSummaryQuick === 'function') ? getStep3ValidationSummaryQuick() : null;
          if (vSummary && vSummary.total > 0) {
            if (vSummary.violated > 0) {
              step3BadgeHtml = `<span class="text-[10px] px-1.5 py-0.2 rounded-full font-extrabold whitespace-nowrap ${
                isStep3Active ? 'bg-rose-300 text-rose-950 shadow-2xs' : 'bg-rose-100 text-rose-800'
              }">위반 ${vSummary.violated}명</span>`;
            } else {
              step3BadgeHtml = `<span class="text-[10px] px-1.5 py-0.2 rounded-full font-extrabold whitespace-nowrap ${
                isStep3Active ? 'bg-emerald-300 text-emerald-950 shadow-2xs' : 'bg-emerald-100 text-emerald-800'
              }">정상</span>`;
            }
          }

          // 전체 시수종합 요약 뱃지
          const acadData = (typeof getAcadData === 'function') ? getAcadData() : {};
          const yData = acadData[MultiState.activeYear] || {};
          const allData = yData['전체'] || {};
          const curCount = (allData.curriculum && Array.isArray(allData.curriculum)) ? allData.curriculum.length : 0;
          const teacherSet = new Set((allData.curriculum || []).map(c => c.teacher).filter(t => t && t !== '폐강'));

          commonTabsContainer.innerHTML = `
            <!-- 위: 3단계 교과군 선택조건 검증 -->
            <button type="button" 
                    onclick="window.toggleStep3OrStep1()"
                    class="px-2.5 py-1 rounded-lg text-xs font-black flex items-center justify-between gap-1.5 transition cursor-pointer select-none h-[26px] ${
                      isStep3Active 
                        ? 'bg-gradient-to-r from-purple-600 to-indigo-700 text-white shadow-xs ring-2 ring-purple-400' 
                        : 'bg-white hover:bg-slate-100 text-slate-700 font-bold border border-slate-200'
                    }"
                    title="3단계: 교과 이수 점검 화면으로 전환">
              <div class="flex items-center gap-1.5 whitespace-nowrap">
                <span>📋</span>
                <span>교과 이수 점검</span>
              </div>
              ${step3BadgeHtml}
            </button>

            <!-- 아래: 전체 시수종합 -->
            <button type="button" 
                    onclick="window.switchAcademicContext('${MultiState.activeYear}', '전체')"
                    class="px-2.5 py-1 rounded-lg text-xs font-black flex items-center justify-between gap-1.5 transition cursor-pointer select-none h-[26px] ${
                      isAllActive 
                        ? 'bg-gradient-to-r from-emerald-600 to-teal-700 text-white shadow-xs ring-2 ring-emerald-400' 
                        : 'bg-white hover:bg-slate-100 text-slate-700 font-bold border border-slate-200'
                    }"
                    title="${MultiState.activeYear} 전학년(1·2·3학년) 교사별 시수 및 교육과정 종합 관리">
              <div class="flex items-center gap-1.5 whitespace-nowrap">
                <span>📊</span>
                <span>전체 시수종합</span>
              </div>
              <div class="flex items-center gap-1 text-[10px] whitespace-nowrap">
                <span class="px-1.5 py-0.2 rounded-full font-bold ${
                  isAllActive ? 'bg-white text-emerald-800 shadow-2xs' : 'bg-slate-100 text-slate-600'
                }">
                  ${curCount > 0 ? `교사 ${teacherSet.size}명` : '교원수급'}
                </span>
                ${curCount > 0 ? `
                  <span class="px-1.5 py-0.2 rounded-full font-bold ${
                    isAllActive ? 'bg-amber-300 text-slate-900 shadow-2xs' : 'bg-amber-100 text-amber-900'
                  }" title="${curCount}개 과목 편성됨">
                    ${curCount}과목
                  </span>
                ` : ''}
              </div>
            </button>
          `;
        }
      } catch (err5) {
        console.error('Error rendering academicCommonTabs:', err5);
      }

      // 기준 날짜 탭 드래그 앤 드롭 순서 변경 바인딩
      try {
        attachYearTabsDragAndDrop();
      } catch (errDrag) {
        console.warn('attachYearTabsDragAndDrop failed silently:', errDrag);
      }
  } catch (globalNavErr) {
    console.error('FATAL in renderYearGradeNav:', globalNavErr);
  }
}
window.renderYearGradeNav = renderYearGradeNav;

    let draggedYearTab = null;

    function attachYearTabsDragAndDrop() {
      const yearContainer = document.getElementById('academicYearTabs');
      if (!yearContainer) return;

      const tabs = yearContainer.querySelectorAll('[data-year]');
      tabs.forEach(tab => {
        const y = tab.getAttribute('data-year');

        tab.addEventListener('dragstart', (e) => {
          draggedYearTab = y;
          e.dataTransfer.effectAllowed = 'move';
          e.dataTransfer.setData('text/plain', y);
          tab.classList.add('opacity-40', 'scale-95');
        });

        tab.addEventListener('dragend', () => {
          draggedYearTab = null;
          tabs.forEach(t => {
            t.classList.remove('opacity-40', 'scale-95');
            t.style.borderLeft = '';
            t.style.borderRight = '';
            t.style.borderTop = '';
            t.style.borderBottom = '';
          });
        });

        tab.addEventListener('dragover', (e) => {
          e.preventDefault();
          e.dataTransfer.dropEffect = 'move';
          if (!draggedYearTab || draggedYearTab === y) return;

          const rect = tab.getBoundingClientRect();
          const isAfter = (e.clientY > rect.top + rect.height / 2);
          if (isAfter) {
            tab.style.borderBottom = '3px solid #3B82F6';
            tab.style.borderTop = '';
          } else {
            tab.style.borderTop = '3px solid #3B82F6';
            tab.style.borderBottom = '';
          }
        });

        tab.addEventListener('dragleave', () => {
          tab.style.borderTop = '';
          tab.style.borderBottom = '';
          tab.style.borderLeft = '';
          tab.style.borderRight = '';
        });

        tab.addEventListener('drop', (e) => {
          e.preventDefault();
          tab.style.borderTop = '';
          tab.style.borderBottom = '';
          tab.style.borderLeft = '';
          tab.style.borderRight = '';
          if (!draggedYearTab || draggedYearTab === y) return;

          const rect = tab.getBoundingClientRect();
          const isAfter = (e.clientY > rect.top + rect.height / 2);

          const fromIdx = MultiState.yearsList.indexOf(draggedYearTab);
          if (fromIdx === -1) return;

          // Remove dragged item
          const [movedItem] = MultiState.yearsList.splice(fromIdx, 1);
          // Calculate new index after removal
          const toIdx = MultiState.yearsList.indexOf(y);
          const insertIdx = isAfter ? toIdx + 1 : toIdx;

          MultiState.yearsList.splice(insertIdx, 0, movedItem);

          const acadYear = MultiState.activeAcademicYear || '2027학년도';
          if (!MultiState.datesByAcademicYear) MultiState.datesByAcademicYear = {};
          MultiState.datesByAcademicYear[acadYear] = [...MultiState.yearsList];

          saveAllState();
          renderYearGradeNav();
        });
      });
    }

    window.switchAcademicContext = switchAcademicContext;

    window.handleEditAcademicYear = function(oldYear, event) {
      if (event) event.stopPropagation();
      const parsedOld = (typeof parseDateRevisionInfo === 'function') ? parseDateRevisionInfo(oldYear) : { tag: '일반', cleanDate: oldYear };
      const input = prompt(
        `[${oldYear}]의 새 이름을 입력하세요:\n(차수 권장 예: [1차] 2026.10.11, [2차] 2026.10.19, [최종] 2026.11.01 등)`,
        oldYear
      );
      if (!input) return;
      let newYear = input.trim();
      if (!newYear) {
        alert('이름을 입력해주세요.');
        return;
      }
      const parsedNew = (typeof parseDateRevisionInfo === 'function') ? parseDateRevisionInfo(newYear) : null;
      if (parsedNew && parsedNew.tag !== '일반' && !newYear.startsWith('[')) {
        newYear = `[${parsedNew.tag}] ${parsedNew.cleanDate}`;
      }
      if (newYear === oldYear) return;
      if (MultiState.yearsList.includes(newYear)) {
        alert(`이미 존재하는 이름입니다: ${newYear}`);
        return;
      }

      // 순서 유지하며 변경
      MultiState.yearsList = MultiState.yearsList.map(y => y === oldYear ? newYear : y);

      // datesByAcademicYear도 함께 갱신
      const acadYear = MultiState.activeAcademicYear || '2027학년도';
      if (!MultiState.datesByAcademicYear) MultiState.datesByAcademicYear = {};
      MultiState.datesByAcademicYear[acadYear] = [...MultiState.yearsList];

      // 데이터 키 변경 (격리 구조)
      const acadData = getAcadData();
      acadData[newYear] = acadData[oldYear] || {
        '2학년': createEmptyGradeState('2학년'),
        '3학년': createEmptyGradeState('3학년'),
        '전체': { curriculum: [], lastUpdated: null }
      };
      delete acadData[oldYear];

      if (MultiState.activeYear === oldYear) {
        MultiState.activeYear = newYear;
      }

      saveAllState();
      renderYearGradeNav();
      alert(`✅ [${oldYear}]이(가) [${newYear}](으)로 성공적으로 변경되었습니다.`);
    };

    window.handleDeleteAcademicYear = function(year, event) {
      if (event) event.stopPropagation();
      if (!MultiState.yearsList || MultiState.yearsList.length <= 1) {
        alert('최소 1개의 기준 날짜 탭은 유지되어야 하므로 삭제할 수 없습니다.');
        return;
      }
      if (!confirm(`[${year}]의 모든 학생 명부, 수강신청 결과 및 그룹핑 배치가 완전히 삭제됩니다.\n정말 삭제하시겠습니까?`)) return;

      MultiState.yearsList = MultiState.yearsList.filter(y => y !== year);
      const acadData = getAcadData();
      delete acadData[year];

      const acadYear = MultiState.activeAcademicYear || '2027학년도';
      if (MultiState.datesByAcademicYear && MultiState.datesByAcademicYear[acadYear]) {
        MultiState.datesByAcademicYear[acadYear] = MultiState.datesByAcademicYear[acadYear].filter(y => y !== year);
      }

      if (MultiState.activeYear === year) {
        MultiState.activeYear = MultiState.yearsList[MultiState.yearsList.length - 1] || '2027';
      }

      switchAcademicContext(MultiState.activeYear, MultiState.activeGrade, false);
      saveAllState();
      renderYearGradeNav();
      alert(`🗑️ [${year}] 기준 날짜 탭이 삭제되었습니다.`);
    };

    function updateModalStats() {
      const detail = document.getElementById('modalStorageDetail');
      if (!detail) return;
      const counts = [];
      const acadData = getAcadData();
      MultiState.yearsList.forEach(y => {
        const yData = acadData[y] || {};
        const c2 = (yData['2학년'] && yData['2학년'].students) ? yData['2학년'].students.length : 0;
        const c3 = (yData['3학년'] && yData['3학년'].students) ? yData['3학년'].students.length : 0;
        counts.push(`${y}: 2학년(${c2}명) · 3학년(${c3}명)`);
      });
      detail.textContent = counts.join(' | ');
    }

    function applyExternalMultiState(externalData, showSuccessMsg = true) {
      if (!externalData || typeof externalData !== 'object') {
        alert('올바른 백업 데이터 형식이 아닙니다.');
        return;
      }

      // Case A: 단일 AppState 형태 (students 또는 sem1Subjects가 최상위에 직접 있는 경우)
      if ((externalData.students || externalData.sem1Subjects) && !externalData.data) {
        const detectedG = externalData.detectedGrade || (externalData.students?.[0]?.studentId?.startsWith('3') ? '3학년' : '2학년');
        const ay = MultiState.activeAcademicYear || '2027학년도';
        const d = MultiState.activeYear || '2027.10.11.';
        
        if (!MultiState.data[ay]) MultiState.data[ay] = {};
        if (!MultiState.data[ay][d]) MultiState.data[ay][d] = {};
        MultiState.data[ay][d][detectedG] = JSON.parse(JSON.stringify(externalData));
        MultiState.activeGrade = detectedG;

        if (externalData.step3LastValidationResult) {
          window._step3LastValidationResult = JSON.parse(JSON.stringify(externalData.step3LastValidationResult));
          MultiState.step3LastValidationResult = window._step3LastValidationResult;
        }

        switchAcademicContext(d, detectedG, false);
        saveAllState();
        renderYearGradeNav();
        updateModalStats();
        if (showSuccessMsg) {
          alert(`🎉 [${detectedG}] 단일 작업 데이터가 성공적으로 복원되었습니다!\n(학생: ${(externalData.students || []).length}명)`);
        }
        return;
      }

      // Case B: MultiState 구조 복원
      const rawData = externalData.data || {};
      const targetAY = externalData.activeAcademicYear || MultiState.activeAcademicYear || '2027학년도';
      MultiState.data = migrateDataStructure(rawData, targetAY);

      // 1. academicYearsList 복원 (MultiState.data에 있는 모든 학년도 키 포함 보장)
      const dataAYKeys = Object.keys(MultiState.data).filter(k => k && k.includes('학년도'));
      let restoredAYList = Array.isArray(externalData.academicYearsList) && externalData.academicYearsList.length > 0
        ? [...externalData.academicYearsList]
        : (dataAYKeys.length > 0 ? dataAYKeys : [targetAY]);
      dataAYKeys.forEach(k => {
        if (!restoredAYList.includes(k)) restoredAYList.push(k);
      });
      if (!restoredAYList.includes(targetAY)) restoredAYList.unshift(targetAY);
      MultiState.academicYearsList = restoredAYList;

      // 2. activeAcademicYear 설정
      if (externalData.activeAcademicYear && restoredAYList.includes(externalData.activeAcademicYear)) {
        MultiState.activeAcademicYear = externalData.activeAcademicYear;
      } else if (restoredAYList.includes(targetAY)) {
        MultiState.activeAcademicYear = targetAY;
      } else {
        MultiState.activeAcademicYear = restoredAYList[0] || '2027학년도';
      }
      const curAY = MultiState.activeAcademicYear;

      // 3. datesByAcademicYear 복원
      if (!MultiState.datesByAcademicYear) MultiState.datesByAcademicYear = {};
      if (externalData.datesByAcademicYear && typeof externalData.datesByAcademicYear === 'object') {
        MultiState.datesByAcademicYear = JSON.parse(JSON.stringify(externalData.datesByAcademicYear));
      }
      // 각 학년도별로 datesByAcademicYear가 비어있다면 MultiState.data[ay]에서 날짜 키 자동 추출
      MultiState.academicYearsList.forEach(ay => {
        if (!MultiState.datesByAcademicYear[ay] || !Array.isArray(MultiState.datesByAcademicYear[ay]) || MultiState.datesByAcademicYear[ay].length === 0) {
          const ayData = MultiState.data[ay] || {};
          const dKeys = Object.keys(ayData).filter(k => k && k !== '전체');
          if (dKeys.length > 0) {
            MultiState.datesByAcademicYear[ay] = dKeys;
          } else if (Array.isArray(externalData.yearsList) && externalData.yearsList.length > 0 && ay === curAY) {
            MultiState.datesByAcademicYear[ay] = [...externalData.yearsList];
          } else {
            const defaultDate = ay.replace(/[^0-9]/g, '') + '.10.11.';
            MultiState.datesByAcademicYear[ay] = [defaultDate];
          }
        }
      });

      // 4. yearsList 및 activeYear 설정 (가장 나중에 만든 탭을 기본 선택)
      MultiState.yearsList = [...(MultiState.datesByAcademicYear[curAY] || ['2027.10.11.'])];
      MultiState.activeYear = MultiState.yearsList[MultiState.yearsList.length - 1] || '2027.10.11.';

      // 5. activeGrade 설정 (기본은 '2학년', 만약 3학년 데이터만 있고 2학년 데이터가 없다면 3학년으로 설정)
      const curDateData = (MultiState.data[curAY] && MultiState.data[curAY][MultiState.activeYear]) || {};
      const hasG2 = curDateData['2학년']?.students?.length > 0 || curDateData['2학년']?.priorData?.students?.length > 0;
      const hasG3 = curDateData['3학년']?.students?.length > 0 || curDateData['3학년']?.priorData?.students?.length > 0;
      
      if (externalData.activeGrade && ['2학년', '3학년', '전체'].includes(externalData.activeGrade)) {
        MultiState.activeGrade = externalData.activeGrade;
      } else if (!hasG2 && hasG3) {
        MultiState.activeGrade = '3학년';
      } else {
        MultiState.activeGrade = '2학년';
      }

      // 6. 교사 순서, 피드백 메모, 교육과정, 출판사, 교과군 복원
      if (Array.isArray(externalData.customTeacherOrder)) {
        MultiState.customTeacherOrder = [...externalData.customTeacherOrder];
      }
      if (Array.isArray(externalData.customMasterSubjects)) {
        MultiState.customMasterSubjects = JSON.parse(JSON.stringify(externalData.customMasterSubjects));
        try { localStorage.setItem('sg_custom_master_subjects', JSON.stringify(MultiState.customMasterSubjects)); } catch (e) {}
      }
      if (Array.isArray(externalData.feedbackMemos)) {
        MultiState.feedbackMemos = JSON.parse(JSON.stringify(externalData.feedbackMemos));
        try { localStorage.setItem('sg_curriculum_feedback_memos', JSON.stringify(MultiState.feedbackMemos)); } catch (e) {}
        if (typeof window.updateFeedbackBadge === 'function') window.updateFeedbackBadge();
      }
      if (externalData.roadmapChecklistByAcademicYear && typeof externalData.roadmapChecklistByAcademicYear === 'object') {
        MultiState.roadmapChecklistByAcademicYear = JSON.parse(JSON.stringify(externalData.roadmapChecklistByAcademicYear));
        try { localStorage.setItem('sg_curriculum_roadmap_checklist', JSON.stringify(MultiState.roadmapChecklistByAcademicYear)); } catch (e) {}
      }
      if (externalData.curriculumByAcademicYear && typeof externalData.curriculumByAcademicYear === 'object') {
        MultiState.curriculumByAcademicYear = {};
        for (const ay in externalData.curriculumByAcademicYear) {
          const arr = externalData.curriculumByAcademicYear[ay];
          if (Array.isArray(arr)) {
            MultiState.curriculumByAcademicYear[ay] = arr.map((c, idx) => sanitizeCurriculumItem(c, idx)).filter(Boolean);
          } else {
            MultiState.curriculumByAcademicYear[ay] = [];
          }
        }
      } else if (Array.isArray(externalData.curriculum)) {
        if (!MultiState.curriculumByAcademicYear) MultiState.curriculumByAcademicYear = {};
        MultiState.curriculumByAcademicYear[curAY] = externalData.curriculum.map((c, idx) => sanitizeCurriculumItem(c, idx)).filter(Boolean);
      }

      if (externalData.publishersByAcademicYear && typeof externalData.publishersByAcademicYear === 'object') {
        MultiState.publishersByAcademicYear = JSON.parse(JSON.stringify(externalData.publishersByAcademicYear));
      }
      if (externalData.publisherSubjectNamesByAcademicYear && typeof externalData.publisherSubjectNamesByAcademicYear === 'object') {
        MultiState.publisherSubjectNamesByAcademicYear = JSON.parse(JSON.stringify(externalData.publisherSubjectNamesByAcademicYear));
      }
      if (externalData.sharedSubjectGroups && typeof externalData.sharedSubjectGroups === 'object') {
        MultiState.sharedSubjectGroups = JSON.parse(JSON.stringify(externalData.sharedSubjectGroups));
      }
      if (externalData.transferCreditAuditConfig && typeof externalData.transferCreditAuditConfig === 'object') {
        MultiState.transferCreditAuditConfig = JSON.parse(JSON.stringify(externalData.transferCreditAuditConfig));
      }
      if (Array.isArray(externalData.registeredTransferStudents)) {
        MultiState.registeredTransferStudents = [...externalData.registeredTransferStudents];
      } else {
        MultiState.registeredTransferStudents = [];
      }
      MultiState.transferAnalysisApplied = !!externalData.transferAnalysisApplied;
      MultiState.creditAuditStudents = Array.isArray(externalData.creditAuditStudents)
        ? JSON.parse(JSON.stringify(externalData.creditAuditStudents))
        : [];
      MultiState.creditAuditRequired = (externalData.creditAuditRequired && typeof externalData.creditAuditRequired === 'object')
        ? JSON.parse(JSON.stringify(externalData.creditAuditRequired))
        : null;
      MultiState.creditAuditFileSummary = externalData.creditAuditFileSummary || '';
      if (typeof restoreCreditAuditStateFromMulti === 'function') {
        restoreCreditAuditStateFromMulti();
      }
      if (externalData.autoRecommendSubjectRules && typeof externalData.autoRecommendSubjectRules === 'object') {
        MultiState.autoRecommendSubjectRules = JSON.parse(JSON.stringify(externalData.autoRecommendSubjectRules));
      }
      if (externalData.subjectGroupsByAcademicYear && typeof externalData.subjectGroupsByAcademicYear === 'object') {
        MultiState.subjectGroupsByAcademicYear = JSON.parse(JSON.stringify(externalData.subjectGroupsByAcademicYear));
        if (!MultiState.sharedSubjectGroups) {
          for (const y of Object.keys(MultiState.subjectGroupsByAcademicYear)) {
            const cand = MultiState.subjectGroupsByAcademicYear[y];
            if (cand && Array.isArray(cand.categories) && cand.categories.length > 0) {
              MultiState.sharedSubjectGroups = JSON.parse(JSON.stringify(cand));
              break;
            }
          }
        }
      }
      if (externalData.neisCurriculumsByAcademicYear && typeof externalData.neisCurriculumsByAcademicYear === 'object') {
        MultiState.neisCurriculumsByAcademicYear = JSON.parse(JSON.stringify(externalData.neisCurriculumsByAcademicYear));
      }
      if (externalData.studentAliasRulesByAcademicYear && typeof externalData.studentAliasRulesByAcademicYear === 'object') {
        MultiState.studentAliasRulesByAcademicYear = JSON.parse(JSON.stringify(externalData.studentAliasRulesByAcademicYear));
      }
      if (externalData.neisCurriculum && typeof externalData.neisCurriculum === 'object') {
        if (!MultiState.neisCurriculumsByAcademicYear) MultiState.neisCurriculumsByAcademicYear = {};
        if (!MultiState.neisCurriculumsByAcademicYear[curAY]) MultiState.neisCurriculumsByAcademicYear[curAY] = {};
        MultiState.neisCurriculumsByAcademicYear[curAY][MultiState.activeGrade || '2학년'] = JSON.parse(JSON.stringify(externalData.neisCurriculum));
      }
      if (externalData.gradeClassCounts && typeof externalData.gradeClassCounts === 'object') {
        MultiState.gradeClassCounts = {
          '1학년': Math.max(1, parseInt(externalData.gradeClassCounts['1학년'] || 2, 10)),
          '2학년': Math.max(1, parseInt(externalData.gradeClassCounts['2학년'] || 2, 10)),
          '3학년': Math.max(1, parseInt(externalData.gradeClassCounts['3학년'] || 2, 10))
        };
      }

      if (typeof updatePublisherButtonUI === 'function') updatePublisherButtonUI();
      if (typeof updateGradeClassCountBadge === 'function') updateGradeClassCountBadge();

      // 7. 3단계 검증 결과 복원 (JSON 파일 저장 당시 점검했던 결과 내용도 함께 불러오기)
      let restoredStep3Result = null;
      if (externalData.step3LastValidationResult && typeof externalData.step3LastValidationResult === 'object') {
        restoredStep3Result = externalData.step3LastValidationResult;
      } else if (externalData.step3ValidationResultsByAcademicYear && externalData.step3ValidationResultsByAcademicYear[curAY]) {
        restoredStep3Result = externalData.step3ValidationResultsByAcademicYear[curAY];
      } else if (curDateData['3학년']?.step3LastValidationResult) {
        restoredStep3Result = curDateData['3학년'].step3LastValidationResult;
      } else if (curDateData[MultiState.activeGrade]?.step3LastValidationResult) {
        restoredStep3Result = curDateData[MultiState.activeGrade].step3LastValidationResult;
      } else if (externalData.data?.[curAY]?.[MultiState.activeYear]?.['3학년']?.step3LastValidationResult) {
        restoredStep3Result = externalData.data[curAY][MultiState.activeYear]['3학년'].step3LastValidationResult;
      }

      if (restoredStep3Result) {
        window._step3LastValidationResult = JSON.parse(JSON.stringify(restoredStep3Result));
        MultiState.step3LastValidationResult = window._step3LastValidationResult;
        if (!MultiState.step3ValidationResultsByAcademicYear) MultiState.step3ValidationResultsByAcademicYear = {};
        MultiState.step3ValidationResultsByAcademicYear[curAY] = window._step3LastValidationResult;
        if (typeof AppState !== 'undefined' && AppState) {
          AppState.step3LastValidationResult = window._step3LastValidationResult;
        }
      } else {
        window._step3LastValidationResult = null;
      }

      switchAcademicContext(MultiState.activeYear, MultiState.activeGrade, false);
      saveAllState();
      renderYearGradeNav();
      updateModalStats();

      // 점검 결과가 복원된 경우 3단계 UI 즉시 동기화
      if (window._step3LastValidationResult && typeof renderStep3UI === 'function') {
        renderStep3UI();
      }

      if (showSuccessMsg) {
        let totalCount = 0;
        const curAcad = getAcadData();
        const dateData = curAcad[MultiState.activeYear] || {};
        ['2학년', '3학년'].forEach(g => {
          if (dateData[g]?.students) totalCount += dateData[g].students.length;
        });
        alert(`🎉 백업 데이터가 성공적으로 반영되었습니다!\n\n` +
              `• 기준 학년도: ${MultiState.activeAcademicYear}\n` +
              `• 기준 날짜: ${MultiState.activeYear} (${MultiState.yearsList.length}개 날짜 탭)\n` +
              `• 현재 활성: ${MultiState.activeGrade}\n` +
              `• 등록 학생: 총 ${totalCount}명`);
      }
    }

    // Modal Event Bindings
    function openCloudModal() {
      updateModalStats();
      const cfgInput = document.getElementById('inputFirebaseConfig');
      if (cfgInput) {
        cfgInput.value = localStorage.getItem(FIREBASE_CONFIG_KEY) || '';
      }
      document.getElementById('cloudSettingsModal')?.classList.remove('hidden');
    }

    function closeCloudModal() {
      document.getElementById('cloudSettingsModal')?.classList.add('hidden');
    }

    document.getElementById('btnCloudStatus')?.addEventListener('click', openCloudModal);
    document.getElementById('btnCloseCloudModal')?.addEventListener('click', closeCloudModal);
    document.getElementById('btnDismissCloudModal')?.addEventListener('click', closeCloudModal);

    // Save Firebase Config
    document.getElementById('btnSaveFirebaseConfig')?.addEventListener('click', () => {
      const val = document.getElementById('inputFirebaseConfig')?.value.trim();
      if (!val) {
        alert('Firebase 설정을 입력해주세요.');
        return;
      }
      try {
        const clean = val.replace(/^[^{]*{/, '{').replace(/}[^}]*$/, '}');
        const cfg = JSON.parse(clean);
        if (!cfg.apiKey || !cfg.projectId) {
          throw new Error('apiKey와 projectId가 필요합니다.');
        }
        localStorage.setItem(FIREBASE_CONFIG_KEY, JSON.stringify(cfg));
        cloudSync.init();
        alert('🎉 Firebase 클라우드 DB 연결 설정이 저장되었습니다!');
        saveAllState();
      } catch (err) {
        alert('Firebase 설정 파싱 오류: ' + err.message);
      }
    });

    document.getElementById('btnClearFirebaseConfig')?.addEventListener('click', () => {
      localStorage.removeItem(FIREBASE_CONFIG_KEY);
      cloudSync.firestoreDb = null;
      cloudSync.firebaseApp = null;
      cloudSync.status = 'local';
      cloudSync.updateUiBadge('local');
      alert('Firebase 클라우드 연동이 해제되었습니다. 로컬 자동 저장 모드로 전환됩니다.');
    });

    // Add Academic Year / Reference Date button
    document.getElementById('btnAddYear')?.addEventListener('click', () => {
      // 차수 자동 추론
      let nextTag = '1차';
      const existingInfo = (MultiState.yearsList || []).map(item => parseDateRevisionInfo(item));
      const maxNum = Math.max(0, ...existingInfo.map(t => t.num));
      if (maxNum > 0 && maxNum < 900) {
        nextTag = `${maxNum + 1}차`;
      } else if (existingInfo.some(t => t.tag === '1차')) {
        nextTag = '2차';
      }

      const today = new Date();
      const yyyy = today.getFullYear();
      const mm = String(today.getMonth() + 1).padStart(2, '0');
      const dd = String(today.getDate()).padStart(2, '0');
      const defaultSuggest = `[${nextTag}] ${yyyy}.${mm}.${dd}.`;

      const input = prompt(
        '추가할 기준 날짜(차수 포함)를 입력하세요:\n(권장 형식: [1차] 2026.10.11, [2차] 2026.10.19, [최종] 2026.11.01 등)',
        defaultSuggest
      );
      if (!input) return;
      let y = input.trim();
      if (!y) {
        alert('입력 내용이 비어 있습니다.');
        return;
      }
      const parsed = parseDateRevisionInfo(y);
      if (parsed.tag !== '일반' && !y.startsWith('[')) {
        y = `[${parsed.tag}] ${parsed.cleanDate}`;
      }
      if (MultiState.yearsList.includes(y)) {
        alert(`이미 존재하는 항목입니다: ${y}`);
        return;
      }

      const acadData = getAcadData();
      const prevYear = MultiState.activeYear;
      const prevCurriculum = (prevYear && acadData[prevYear]?.['전체']?.curriculum) || [];

      MultiState.yearsList.push(y);
      const currAY = MultiState.activeAcademicYear || '2027학년도';
      if (!MultiState.datesByAcademicYear) MultiState.datesByAcademicYear = {};
      MultiState.datesByAcademicYear[currAY] = MultiState.yearsList;

      if (!acadData[y]) {
        acadData[y] = {
          '2학년': createEmptyGradeState('2학년'),
          '3학년': createEmptyGradeState('3학년'),
          '전체': { curriculum: [], lastUpdated: null }
        };

        // 이전 기준 날짜의 학생 수강신청 데이터(2학년, 3학년) 복사 여부 질문
        if (prevYear && acadData[prevYear]) {
          const prevG2 = acadData[prevYear]['2학년'];
          const prevG3 = acadData[prevYear]['3학년'];
          const c2 = (prevG2 && prevG2.students) ? prevG2.students.length : 0;
          const c3 = (prevG3 && prevG3.students) ? prevG3.students.length : 0;

          if (c2 > 0 || c3 > 0) {
            if (confirm(`💡 새 기준 날짜 [${y}] 생성 안내:\n\n이전 기준 날짜 [${prevYear}]의 수강신청 데이터(2학년 ${c2}명, 3학년 ${c3}명)를 새 탭으로 복사해 오시겠습니까?\n\n- [확인]: 이전 데이터(학생 명부 및 선택 과목)를 유지한 상태로 새 탭 시작\n- [취소]: 빈 상태로 시작 (새로운 엑셀 설문 파일 업로드 필요)`)) {
              if (c2 > 0 && prevG2) {
                acadData[y]['2학년'] = JSON.parse(JSON.stringify(prevG2));
                acadData[y]['2학년']._closedImportedFromPrev = true;
              }
              if (c3 > 0 && prevG3) {
                acadData[y]['3학년'] = JSON.parse(JSON.stringify(prevG3));
                acadData[y]['3학년']._closedImportedFromPrev = true;
              }
            }
          }
        }
      }

      switchAcademicContext(y, MultiState.activeGrade);

      if (prevCurriculum && prevCurriculum.length > 0) {
        if (confirm(`💡 새 기준 날짜 [${y}] 생성 안내:\n\n이전 기준 날짜 [${prevYear}]의 '전체 시수종합' 최신 데이터(${prevCurriculum.length}개 과목)를 새 탭으로 복사해 오시겠습니까?\n\n- [확인]: 이전 탭의 최신 수정본을 즉시 복사하여 작업 시작\n- [취소]: 빈 상태로 시작 (다운로드한 엑셀 파일을 나중에 업로드 가능)`)) {
          const clonedCurriculum = JSON.parse(JSON.stringify(prevCurriculum));
          setAllGradesCurriculum(clonedCurriculum);
          renderAllGradesDashboard();
        }
      }

      saveAllState();
    });

    // ==========================================
    // BACKUP & RESTORE DATA (.json)
    // ==========================================

    window.generateFullBackupJsonString = function() {
      if (typeof getStep3Data === 'function' && typeof saveStep3Data === 'function') {
        try { saveStep3Data(getStep3Data()); } catch (e) {}
      }
      if (typeof syncStep3ValidationResultToState === 'function') {
        syncStep3ValidationResultToState();
      }
      syncCurrentToMulti();
      return JSON.stringify(MultiState, null, 2);
    };

    window.generateDefaultBackupFileName = function() {
      return buildExportFileName("수강신청 및 그룹핑 데이터", "json");
    };

    window.exportStandardDownload = function() {
      if (typeof window.closeSaveDropdown === 'function') window.closeSaveDropdown();
      const jsonStr = window.generateFullBackupJsonString();
      const filename = window.generateDefaultBackupFileName();
      const jsonBlob = new Blob([jsonStr], { type: 'application/json;charset=utf-8;' });
      const url = URL.createObjectURL(jsonBlob);
      const dlAnchor = document.createElement('a');
      dlAnchor.setAttribute("href", url);
      dlAnchor.setAttribute("download", filename);
      document.body.appendChild(dlAnchor);
      dlAnchor.click();
      setTimeout(() => {
        URL.revokeObjectURL(url);
        dlAnchor.remove();
      }, 500);
    };

    let rememberedDirHandle = null;

    // ==========================================
    // GLOBAL EXCEL FILE EXPORTER (상단 '경로' 폴더에 자동 저장, 미지정 시 기본 다운로드)
    // ==========================================
    // ==========================================
    // UNIFIED FILE SAVER (상단 '경로' 폴더에 자동 저장, 미지정 시 파일 선택창 또는 브라우저 다운로드)
    // ==========================================
    window.saveFileToDirectoryOrDownload = async function(content, filename, mimeType = 'application/octet-stream', description = '파일') {
      let dirHandle = rememberedDirHandle;
      if (!dirHandle && typeof getSavedDirHandle === 'function') {
        dirHandle = await getSavedDirHandle();
      }

      // 1. 상단 [📁 경로 지정]에서 지정된 폴더가 있는 경우
      if (dirHandle && window.showDirectoryPicker) {
        try {
          if (typeof dirHandle.queryPermission === 'function') {
            let perm = await dirHandle.queryPermission({ mode: 'readwrite' });
            if (perm !== 'granted') {
              perm = await dirHandle.requestPermission({ mode: 'readwrite' });
              if (perm !== 'granted') throw new Error('Permission denied');
            }
          }

          const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
          const writable = await fileHandle.createWritable();
          if (content instanceof Blob) {
            await writable.write(content);
          } else if (content instanceof ArrayBuffer || ArrayBuffer.isView(content)) {
            await writable.write(content);
          } else {
            await writable.write(String(content));
          }
          await writable.close();

          if (typeof updateSaveDirectoryUI === 'function') updateSaveDirectoryUI(dirHandle.name);
          if (typeof showSaveToast === 'function') {
            showSaveToast(`📁 <b>[${dirHandle.name}]</b> 폴더에 저장되었습니다!<br><span class="text-[11px] opacity-80 font-normal">📄 ${filename}</span>`, true);
          }
          return { success: true, method: 'directory', dirName: dirHandle.name };
        } catch (err) {
          console.warn('saveFileToDirectoryOrDownload dirHandle write failed, attempting save picker or fallback:', err);
        }
      }

      // 2. 지정된 폴더가 없거나 쓰기 실패 시, 브라우저가 showSaveFilePicker를 지원하면 사용자가 저장 경로를 직접 선택할 수 있도록 대화상자 표시
      if (window.showSaveFilePicker) {
        try {
          const ext = filename.split('.').pop()?.toLowerCase() || '';
          let types = [];
          if (ext === 'html') {
            types = [{ description: 'HTML 웹페이지 (*.html)', accept: { 'text/html': ['.html'] } }];
          } else if (ext === 'xlsx') {
            types = [{ description: '엑셀 파일 (*.xlsx)', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'] } }];
          } else if (ext === 'json') {
            types = [{ description: 'JSON 백업 파일 (*.json)', accept: { 'application/json': ['.json'] } }];
          }

          const pickerOptions = { suggestedName: filename };
          if (types.length > 0) pickerOptions.types = types;

          const fileHandle = await window.showSaveFilePicker(pickerOptions);
          const writable = await fileHandle.createWritable();
          if (content instanceof Blob) {
            await writable.write(content);
          } else if (content instanceof ArrayBuffer || ArrayBuffer.isView(content)) {
            await writable.write(content);
          } else {
            await writable.write(String(content));
          }
          await writable.close();

          if (typeof showSaveToast === 'function') {
            showSaveToast(`💾 지정하신 경로에 파일이 성공적으로 저장되었습니다!<br><span class="text-[11px] opacity-80 font-normal">📄 ${filename}</span>`, true);
          }
          return { success: true, method: 'picker' };
        } catch (err) {
          if (err.name === 'AbortError') {
            return { success: false, cancelled: true };
          }
          console.warn('showSaveFilePicker fallback:', err);
        }
      }

      // 3. 마지막 폴백: 브라우저 기본 다운로드
      const blob = (content instanceof Blob) ? content : new Blob([content], { type: mimeType });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      setTimeout(() => {
        URL.revokeObjectURL(url);
        a.remove();
      }, 1000);

      if (typeof showSaveToast === 'function') {
        showSaveToast(`📥 브라우저 다운로드 폴더에 저장되었습니다.<br><span class="text-[11px] opacity-80 font-normal">📄 ${filename}</span>`, true);
      }
      return { success: true, method: 'download' };
    };

    // ==========================================
    // GLOBAL EXCEL FILE EXPORTER (상단 '경로' 폴더에 자동 저장, 미지정 시 파일 선택창)
    // ==========================================
    window.saveExcelFile = async function(wb, filename) {
      let excelBuffer = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });

      // JSZip 고급 후처리 (틀고정, 페이지 레이아웃 보기, 인쇄 설정, 인쇄 제목 반복열, 1페이지 맞춤)
      if (typeof JSZip !== 'undefined') {
        try {
          const zip = await JSZip.loadAsync(excelBuffer);
          let modified = false;

          for (let idx = 0; idx < (wb.SheetNames || []).length; idx++) {
            const sName = wb.SheetNames[idx];
            const sheet = wb.Sheets[sName];
            if (!sheet) continue;

            const targetXmlName = `xl/worksheets/sheet${idx + 1}.xml`;
            const zipFile = zip.file(targetXmlName);
            if (!zipFile) continue;

            let sheetXml = await zipFile.async('text');
            let sheetModified = false;

            // 1. sheetPr (1페이지 맞춤 등)
            if (sheet['!sheetPr']?.pageSetUpPr?.fitToPage) {
              if (!sheetXml.includes('<sheetPr>')) {
                const prXml = '<sheetPr><pageSetUpPr fitToPage="1"/></sheetPr>';
                if (sheetXml.includes('<dimension')) {
                  sheetXml = sheetXml.replace('<dimension', `${prXml}<dimension`);
                } else if (sheetXml.includes('<sheetViews')) {
                  sheetXml = sheetXml.replace('<sheetViews', `${prXml}<sheetViews`);
                } else {
                  sheetXml = sheetXml.replace(/(<worksheet[^>]*>)/, `$1${prXml}`);
                }
                sheetModified = true;
              } else if (!sheetXml.includes('fitToPage="1"')) {
                sheetXml = sheetXml.replace('<sheetPr>', '<sheetPr><pageSetUpPr fitToPage="1"/>');
                sheetModified = true;
              }
            }

            // 2. sheetView & 틀고정 (E6: xSplit=4, ySplit=5) 및 보기 모드/배율(pageBreakPreview, zoomScale)
            const freeze = sheet['!freeze'];
            const viewOpts = sheet['!sheetViewOptions'];
            if (freeze || viewOpts) {
              let paneInnerXml = '';
              if (freeze) {
                const xSplit = freeze?.xSplit || 0;
                const ySplit = freeze?.ySplit || 0;
                let topLeft = freeze?.topLeftCell || '';
                if (!topLeft) {
                  if (xSplit > 0 && ySplit > 0) {
                    topLeft = `${XLSX.utils.encode_col(xSplit)}${ySplit + 1}`;
                  } else if (xSplit > 0) {
                    topLeft = `${XLSX.utils.encode_col(xSplit)}1`;
                  } else {
                    topLeft = `A${ySplit + 1}`;
                  }
                }

                let activePane = 'bottomLeft';
                if (xSplit > 0 && ySplit > 0) activePane = 'bottomRight';
                else if (xSplit > 0) activePane = 'topRight';

                if (xSplit > 0 || ySplit > 0) {
                  const splitAttrs = [];
                  if (xSplit > 0) splitAttrs.push(`xSplit="${xSplit}"`);
                  if (ySplit > 0) splitAttrs.push(`ySplit="${ySplit}"`);
                  splitAttrs.push(`topLeftCell="${topLeft}"`);
                  splitAttrs.push(`activePane="${activePane}"`);
                  splitAttrs.push(`state="frozen"`);
                  paneInnerXml = `<pane ${splitAttrs.join(' ')}/><selection pane="${activePane}" activeCell="${topLeft}" sqref="${topLeft}"/>`;
                }
              }

              const viewAttrs = ['workbookViewId="0"'];
              if (viewOpts?.view) viewAttrs.push(`view="${viewOpts.view}"`);
              if (viewOpts?.zoomScale) viewAttrs.push(`zoomScale="${viewOpts.zoomScale}"`);
              const newSheetView = paneInnerXml
                ? `<sheetView ${viewAttrs.join(' ')}>${paneInnerXml}</sheetView>`
                : `<sheetView ${viewAttrs.join(' ')}/>`;

              if (sheetXml.includes('<sheetView workbookViewId="0"/>')) {
                sheetXml = sheetXml.replace('<sheetView workbookViewId="0"/>', newSheetView);
                sheetModified = true;
              } else if (sheetXml.includes('<sheetView workbookViewId="0">')) {
                sheetXml = sheetXml.replace(/<sheetView workbookViewId="0"[^>]*>[\s\S]*?<\/sheetView>/, newSheetView);
                sheetModified = true;
              } else if (sheetXml.includes('<sheetViews>')) {
                sheetXml = sheetXml.replace('<sheetViews>', `<sheetViews>${newSheetView}`);
                sheetModified = true;
              }
            }

            // 3. pageMargins & pageSetup (반드시 ignoredErrors 앞에 위치해야 유효한 OOXML 스키마 순서 충족)
            if (sheet['!pageSetup']) {
              const ps = sheet['!pageSetup'];
              const paperSize = ps.paperSize || 12; // JIS B4 표준
              const orientation = ps.orientation || 'landscape';
              const fitW = ps.fitToWidth != null ? ps.fitToWidth : 1;
              const fitH = ps.fitToHeight != null ? ps.fitToHeight : 1;

              // 기존 pageMargins/pageSetup 제거 (위치 순서 보장용)
              sheetXml = sheetXml.replace(/<pageMargins[^>]*\/>/g, '');
              sheetXml = sheetXml.replace(/<pageSetup[^>]*\/>/g, '');

              const marginsAndSetupXml = `<pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/><pageSetup paperSize="${paperSize}" orientation="${orientation}" fitToWidth="${fitW}" fitToHeight="${fitH}"/>`;

              if (sheetXml.includes('<ignoredErrors')) {
                sheetXml = sheetXml.replace('<ignoredErrors', `${marginsAndSetupXml}<ignoredErrors`);
              } else {
                sheetXml = sheetXml.replace('</worksheet>', `${marginsAndSetupXml}</worksheet>`);
              }
              sheetModified = true;
            }

            // 4. 1행, 2행 '선택 영역의 가운데로' 정렬을 위해 빈 셀(v가 비어있는 셀)만 빈 문자열 데이터 제거 (J1, J2 등 실제 값이 있는 셀은 보존)
            if (sheetXml.includes('<row r="1"') || sheetXml.includes('<row r="2"')) {
              sheetXml = sheetXml.replace(/(<row r="[12]"[^>]*>)([\s\S]*?)(<\/row>)/g, (match, openRow, rowContent, closeRow) => {
                const cleanedContent = rowContent.replace(/<c r="([A-Z0-9]+)"([^>]*)>[\s\S]*?<\/c>/g, (cMatch, cellRef, attrs) => {
                  if (/^A[12]$/.test(cellRef)) return cMatch;
                  const cellObj = sheet[cellRef];
                  if (cellObj && cellObj.v !== undefined && cellObj.v !== null && String(cellObj.v) !== '') {
                    return cMatch;
                  }
                  const cleanAttrs = attrs.replace(/\s*t="[^"]*"/g, '');
                  return `<c r="${cellRef}"${cleanAttrs}/>`;
                });
                return `${openRow}${cleanedContent}${closeRow}`;
              });
              sheetModified = true;
            }

            // 5. 셀 부분 서식 (Rich Text: 타이틀 내 '1학기'/'2학기' 등 부분 색상 적용)
            if (sheet['!richTextCells']) {
              const escXml = (s) => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
              for (const [cellRef, runs] of Object.entries(sheet['!richTextCells'])) {
                if (!Array.isArray(runs) || runs.length === 0) continue;
                const runsXml = runs.map(r => {
                  const szVal = r.sz || 20;
                  const rgbVal = (r.color || '0F172A').replace('#', '');
                  const argbVal = rgbVal.length === 6 ? `FF${rgbVal}` : rgbVal;
                  const bTag = r.bold ? '<b/>' : '';
                  const fontName = escXml(r.font || '맑은 고딕');
                  return `<r><rPr>${bTag}<sz val="${szVal}"/><color rgb="${argbVal}"/><rFont val="${fontName}"/></rPr><t xml:space="preserve">${escXml(r.text)}</t></r>`;
                }).join('');
                const cellRegex = new RegExp(`<c r="${cellRef}"([^>]*)>(?:[\\s\\S]*?<\\/c>|\\s*\\/>)`);
                if (cellRegex.test(sheetXml)) {
                  sheetXml = sheetXml.replace(cellRegex, (m, attrs) => {
                    const sMatch = attrs.match(/\ss="[^"]*"/);
                    const sAttr = sMatch ? sMatch[0] : '';
                    return `<c r="${cellRef}"${sAttr} t="inlineStr"><is>${runsXml}</is></c>`;
                  });
                  sheetModified = true;
                }
              }
            }

            if (sheetModified) {
              zip.file(targetXmlName, sheetXml);
              modified = true;
            }
          }

          // 4. xl/workbook.xml 확인 및 인쇄 반복 열(_xlnm.Print_Titles) 주입/보완
          const wbXmlFile = zip.file('xl/workbook.xml');
          if (wbXmlFile) {
            let wbXml = await wbXmlFile.async('text');
            let wbModified = false;

            for (let idx = 0; idx < (wb.SheetNames || []).length; idx++) {
              const sName = wb.SheetNames[idx];
              const sheet = wb.Sheets[sName];
              if (!sheet || !sheet['!printTitles']) continue;

              const repCols = sheet['!printTitles'].repeatingColumns; // e.g. '$A:$C'
              if (repCols) {
                const defEntry = `<definedName name="_xlnm.Print_Titles" localSheetId="${idx}">&apos;${sName}&apos;!${repCols}</definedName>`;
                if (!wbXml.includes(`name="_xlnm.Print_Titles" localSheetId="${idx}"`)) {
                  if (wbXml.includes('<definedNames>')) {
                    wbXml = wbXml.replace('<definedNames>', `<definedNames>${defEntry}`);
                  } else {
                    wbXml = wbXml.replace('</workbook>', `<definedNames>${defEntry}</definedNames></workbook>`);
                  }
                  wbModified = true;
                }
              }
            }

            if (wbModified) {
              zip.file('xl/workbook.xml', wbXml);
              modified = true;
            }
          }

          if (modified) {
            excelBuffer = await zip.generateAsync({ type: 'arraybuffer' });
          }
        } catch (zErr) {
          console.warn('JSZip advanced post-processing skipped:', zErr);
        }
      }

      return await window.saveFileToDirectoryOrDownload(
        excelBuffer,
        filename,
        'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
        '엑셀 파일'
      );
    };

    function openAppIndexedDB() {
      return new Promise((resolve) => {
        try {
          if (!window.indexedDB) return resolve(null);
          const req = indexedDB.open('SangjiCourseRegHandleDB', 3);
          req.onupgradeneeded = (e) => {
            const db = e.target.result;
            if (!db.objectStoreNames.contains('handles')) {
              db.createObjectStore('handles');
            }
            if (!db.objectStoreNames.contains('stateCache')) {
              db.createObjectStore('stateCache');
            }
          };
          req.onsuccess = (e) => resolve(e.target.result);
          req.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    }

    async function saveMultiStateToIDBCache(jsonStr) {
      if (!jsonStr) return false;
      const db = await openAppIndexedDB();
      if (!db) return false;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction('stateCache', 'readwrite');
          const store = tx.objectStore('stateCache');
          store.put(jsonStr, typeof STORAGE_KEY !== 'undefined' ? STORAGE_KEY : 'SANGJI_COURSE_REG_MULTI_V6');
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch {
          resolve(false);
        }
      });
    }
    window.saveMultiStateToIDBCache = saveMultiStateToIDBCache;

    async function loadMultiStateFromIDBCache() {
      const db = await openAppIndexedDB();
      if (!db) return null;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction('stateCache', 'readonly');
          const store = tx.objectStore('stateCache');
          const getReq = store.get(typeof STORAGE_KEY !== 'undefined' ? STORAGE_KEY : 'SANGJI_COURSE_REG_MULTI_V6');
          getReq.onsuccess = () => resolve(getReq.result || null);
          getReq.onerror = () => resolve(null);
        } catch {
          resolve(null);
        }
      });
    }
    window.loadMultiStateFromIDBCache = loadMultiStateFromIDBCache;

    async function clearMultiStateIDBCache() {
      const db = await openAppIndexedDB();
      if (!db) return false;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction('stateCache', 'readwrite');
          const store = tx.objectStore('stateCache');
          store.delete(typeof STORAGE_KEY !== 'undefined' ? STORAGE_KEY : 'SANGJI_COURSE_REG_MULTI_V6');
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch {
          resolve(false);
        }
      });
    }
    window.clearMultiStateIDBCache = clearMultiStateIDBCache;

    async function getSavedDirHandle() {
      if (rememberedDirHandle) return rememberedDirHandle;
      const db = await openAppIndexedDB();
      if (!db) return null;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction('handles', 'readonly');
          const store = tx.objectStore('handles');
          const getReq = store.get('savedDirHandle');
          getReq.onsuccess = () => {
            rememberedDirHandle = getReq.result || null;
            resolve(rememberedDirHandle);
          };
          getReq.onerror = () => resolve(null);
        } catch { resolve(null); }
      });
    }

    async function setSavedDirHandle(handle) {
      rememberedDirHandle = handle;
      if (!handle) return false;
      const db = await openAppIndexedDB();
      if (!db) return false;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction('handles', 'readwrite');
          const store = tx.objectStore('handles');
          store.put(handle, 'savedDirHandle');
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch { resolve(false); }
      });
    }

    async function clearSavedDirHandle() {
      rememberedDirHandle = null;
      const db = await openAppIndexedDB();
      if (!db) return false;
      return new Promise((resolve) => {
        try {
          const tx = db.transaction('handles', 'readwrite');
          const store = tx.objectStore('handles');
          store.delete('savedDirHandle');
          store.delete('lastSaveHandle');
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => resolve(false);
        } catch { resolve(false); }
      });
    }

    // 알림 토스트 (모달 방해 없이 즉각적인 시각 피드백 제공)
    function showSaveToast(message, isSuccess = true) {
      let toast = document.getElementById('sangjiSaveToast');
      if (!toast) {
        toast = document.createElement('div');
        toast.id = 'sangjiSaveToast';
        toast.className = 'fixed top-5 right-5 z-[9999] px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2.5 text-xs font-semibold transition-all duration-300 transform -translate-y-4 opacity-0 pointer-events-none';
        document.body.appendChild(toast);
      }
      toast.className = `fixed top-5 right-5 z-[9999] px-4 py-3 rounded-xl shadow-2xl flex items-center gap-2.5 text-xs font-semibold transition-all duration-300 transform translate-y-0 opacity-100 ${
        isSuccess ? 'bg-slate-900 text-white border border-slate-700' : 'bg-rose-600 text-white'
      }`;
      toast.innerHTML = message;

      if (window._sangjiSaveToastTimer) clearTimeout(window._sangjiSaveToastTimer);
      window._sangjiSaveToastTimer = setTimeout(() => {
        toast.className = toast.className.replace('translate-y-0 opacity-100', '-translate-y-4 opacity-0 pointer-events-none');
      }, 2800);
    }

    function updateSaveDirectoryUI(dirName) {
      const dirText = document.getElementById('saveDirButtonText');
      const dirBtn = document.getElementById('btnSetSaveDirectory');
      const saveBtn = document.getElementById('btnHeaderExportSession');
      if (dirName) {
        const shortName = dirName.length > 10 ? dirName.slice(0, 9) + '…' : dirName;
        if (dirText) dirText.textContent = `경로: ${shortName}`;
        if (dirBtn) {
          dirBtn.title = `현재 지정된 폴더: [${dirName}]\n클릭하면 저장 경로를 다른 폴더로 변경할 수 있습니다.`;
          dirBtn.classList.add('border-blue-400', 'bg-blue-50/60', 'text-blue-800');
          dirBtn.classList.remove('text-slate-700', 'bg-slate-50', 'border-slate-300');
        }
        if (saveBtn) {
          saveBtn.title = `클릭 시 [${dirName}] 폴더에 시간별 새 파일로 즉시 저장합니다.`;
        }
      } else {
        if (dirText) dirText.textContent = '경로 지정';
        if (dirBtn) {
          dirBtn.title = '작업 파일이 저장될 폴더 경로를 지정합니다 (최초 1회 설정 시 계속 유지)';
          dirBtn.classList.remove('border-blue-400', 'bg-blue-50/60', 'text-blue-800');
          dirBtn.classList.add('text-slate-700', 'bg-slate-50', 'border-slate-300');
        }
        if (saveBtn) {
          saveBtn.title = '클릭 시 지정된 경로에 작업 데이터를 바로 저장합니다. (미지정 시 폴더 선택)';
        }
      }
    }
    window.updateSaveButtonTooltip = updateSaveDirectoryUI;

    // 경로 지정 메뉴 (최초 1회 지정 시 IndexedDB에 영구 저장)
    window.selectSaveDirectory = async function() {
      if (!window.showDirectoryPicker) {
        alert('현재 사용 중인 브라우저에서는 폴더 직접 지정 기능이 지원되지 않습니다.\n(Chrome 또는 Edge 최신 버전을 권장합니다)\n\n작업 저장 시 브라우저 기본 다운로드 폴더에 자동 저장됩니다.');
        return;
      }

      try {
        const dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
        if (dirHandle) {
          await setSavedDirHandle(dirHandle);
          updateSaveDirectoryUI(dirHandle.name);
          alert(`✅ 저장 경로가 [${dirHandle.name}] 폴더로 지정되었습니다!\n\n앞으로 [작업 저장] 버튼을 누르면 이 폴더에 바로바로 새 파일로 안전하게 저장됩니다.`);
        }
      } catch (err) {
        if (err.name === 'AbortError') return; // User cancelled
        console.warn('showDirectoryPicker error:', err);
        alert('폴더 접근 권한을 얻지 못했거나 취소되었습니다.');
      }
    };
    window.saveWithNewLocation = window.selectSaveDirectory;

    // 작업 저장 버튼 (누르면 바로바로 저장)
    window.handleMainSaveButtonClick = async function() {
      const jsonStr = window.generateFullBackupJsonString();
      const filename = window.generateDefaultBackupFileName();

      let dirHandle = rememberedDirHandle;
      if (!dirHandle) dirHandle = await getSavedDirHandle();

      // 저장 경로가 아직 지정되지 않은 경우 최초 1회 폴더 선택 대화상자 표시
      if (!dirHandle && window.showDirectoryPicker) {
        try {
          alert('📁 작업 데이터를 저장할 폴더를 먼저 지정해주세요.\n(한 번 지정하면 이후부터는 버튼 클릭 시 바로바로 자동 저장됩니다)');
          dirHandle = await window.showDirectoryPicker({ mode: 'readwrite' });
          if (dirHandle) {
            await setSavedDirHandle(dirHandle);
            updateSaveDirectoryUI(dirHandle.name);
          }
        } catch (err) {
          if (err.name === 'AbortError') return; // 취소한 경우 저장 진행 안함
          console.warn('showDirectoryPicker error during save:', err);
        }
      }

      // 지정된 폴더가 있으면 해당 폴더에 즉시 저장
      if (dirHandle && window.showDirectoryPicker) {
        try {
          if (typeof dirHandle.queryPermission === 'function') {
            let perm = await dirHandle.queryPermission({ mode: 'readwrite' });
            if (perm !== 'granted') {
              perm = await dirHandle.requestPermission({ mode: 'readwrite' });
              if (perm !== 'granted') throw new Error('Permission denied');
            }
          }

          // 해당 폴더 안에 시간별 새 파일 생성
          const fileHandle = await dirHandle.getFileHandle(filename, { create: true });
          const writable = await fileHandle.createWritable();
          await writable.write(jsonStr);
          await writable.close();

          updateSaveDirectoryUI(dirHandle.name);

          // 버튼 시각 피드백
          const btnText = document.getElementById('saveButtonText');
          if (btnText) {
            const originalText = btnText.textContent;
            btnText.textContent = '저장 완료! ✓';
            setTimeout(() => {
              btnText.textContent = originalText;
            }, 1800);
          }

          // 상단 플로팅 토스트 표시 (화면 흐름을 끊지 않고 즉시 확인)
          showSaveToast(`💾 <b>[${dirHandle.name}]</b> 폴더에 바로 저장되었습니다!<br><span class="text-[11px] opacity-80 font-normal">📄 ${filename}</span>`, true);
          return;
        } catch (err) {
          console.warn('save to directory handle error, falling back:', err);
        }
      }

      // 폴더 미지정 상태이거나 File System Access 미지원 브라우저인 경우 표준 다운로드
      window.exportStandardDownload();
      const btnText = document.getElementById('saveButtonText');
      if (btnText) {
        const originalText = btnText.textContent;
        btnText.textContent = '저장 완료! ✓';
        setTimeout(() => {
          btnText.textContent = originalText;
        }, 1800);
      }
      showSaveToast(`📥 다운로드 폴더에 저장되었습니다!<br><span class="text-[11px] opacity-80 font-normal">📄 ${filename}</span>`, true);
    };

    // 저장된 폴더 핸들이 있으면 시작 시 UI에 반영
    getSavedDirHandle().then(handle => {
      if (handle && handle.name) updateSaveDirectoryUI(handle.name);
    });

    window.exportFullBackupJson = window.handleMainSaveButtonClick;
    document.getElementById('btnExportFullBackupJson')?.addEventListener('click', window.exportFullBackupJson);

    // Restore from JSON (Available globally for header, dropzone and modal)
    window.importBackupJsonFile = function(file) {
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (event) => {
        let json;
        try {
          let rawText = event.target.result;
          if (typeof rawText === 'string') {
            if (rawText.charCodeAt(0) === 0xFEFF) {
              rawText = rawText.slice(1);
            }
            rawText = rawText.trim();
          }
          json = JSON.parse(rawText);
        } catch (parseErr) {
          console.error('JSON Syntax Parse Error:', parseErr);
          alert('❌ 백업 파일 파싱 실패 (JSON 형식 오류):\n' + parseErr.message + '\n\n올바른 .json 형식의 백업 파일인지 확인해주세요.');
          return;
        }

        try {
          if (!json || typeof json !== 'object') {
            alert('올바른 백업 JSON 파일 형식이 아닙니다 (내용이 비어있거나 올바른 데이터 객체가 아닙니다).');
            return;
          }

          // 감싸진 형태 풀기 (예: { MultiState: { ... } } 또는 { multiState: { ... } })
          if (json.MultiState && typeof json.MultiState === 'object') json = json.MultiState;
          else if (json.multiState && typeof json.multiState === 'object') json = json.multiState;
          else if (json.state && typeof json.state === 'object') json = json.state;
          else if (json.appState && typeof json.appState === 'object') json = json.appState;
          else if (json.AppState && typeof json.AppState === 'object') json = json.AppState;

          if (json.data || json.yearsList || json.academicYearsList || json.curriculumByAcademicYear || json.curriculum || json.students || json.sem1Subjects) {
            applyExternalMultiState(json, true);
            closeCloudModal();
          } else {
            alert('올바른 백업 JSON 파일 형식이 아닙니다.\n(필수 백업 항목인 data, yearsList, students 등을 찾을 수 없습니다)');
          }
        } catch (applyErr) {
          console.error('Data Restore Application Error:', applyErr);
          alert('❌ 백업 데이터 복원 적용 실패:\n' + applyErr.message + '\n\n백업 데이터를 화면에 반영하는 중 오류가 발생했습니다.');
        }
      };
      reader.readAsText(file, 'UTF-8');
    };
    document.getElementById('inputRestoreBackupJson')?.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) window.importBackupJsonFile(file);
      e.target.value = '';
    });

    // Reset active grade only
    document.getElementById('btnResetActiveGradeOnly')?.addEventListener('click', () => {
      if (!confirm(`현재 [${MultiState.activeGrade}]의 학생 명단, 선택과목 매트릭스, 사전데이터 및 그룹핑 결과를 모두 초기화하시겠습니까?`)) return;
      window.resetCurrentGradeClean(MultiState.activeGrade);
      closeCloudModal();
      alert(`[${MultiState.activeGrade}] 데이터가 완전히 초기화되었습니다.`);
    });

    // ==========================================
    // 📝 피드백 / 인수인계 메모 관리
    // ==========================================
    const FEEDBACK_STORAGE_KEY = 'sg_curriculum_feedback_memos';
    window._feedbackActiveFilter = 'all';

    function loadFeedbackMemos() {
      if (Array.isArray(MultiState?.feedbackMemos) && MultiState.feedbackMemos.length > 0) {
        return MultiState.feedbackMemos;
      }
      try {
        const raw = localStorage.getItem(FEEDBACK_STORAGE_KEY);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) {
            if (MultiState) MultiState.feedbackMemos = parsed;
            return parsed;
          }
        }
      } catch (e) {}
      if (MultiState && !Array.isArray(MultiState.feedbackMemos)) MultiState.feedbackMemos = [];
      return MultiState?.feedbackMemos || [];
    }

    function saveFeedbackMemos(list) {
      if (MultiState) MultiState.feedbackMemos = list;
      try { localStorage.setItem(FEEDBACK_STORAGE_KEY, JSON.stringify(list)); } catch (e) {}
      if (typeof saveMultiStateToStorage === 'function') {
        try { saveMultiStateToStorage(); } catch (e) {}
      }
      updateFeedbackBadge();
    }

    function updateFeedbackBadge() {
      const badge = document.getElementById('feedbackCountBadge');
      if (!badge) return;
      const list = loadFeedbackMemos();
      const pendingCnt = list.filter(m => !m.done).length;
      if (pendingCnt > 0) {
        badge.textContent = String(pendingCnt);
        badge.classList.remove('hidden');
      } else {
        badge.classList.add('hidden');
      }
    }
    window.updateFeedbackBadge = updateFeedbackBadge;

    function openFeedbackMemoModal() {
      const modal = document.getElementById('feedbackMemoModal');
      if (!modal) return;
      renderFeedbackMemoModal();
      modal.classList.remove('hidden');
    }
    window.openFeedbackMemoModal = openFeedbackMemoModal;

    function closeFeedbackMemoModal() {
      const modal = document.getElementById('feedbackMemoModal');
      if (modal) modal.classList.add('hidden');
    }
    window.closeFeedbackMemoModal = closeFeedbackMemoModal;

    function setFeedbackFilter(filterKey) {
      window._feedbackActiveFilter = filterKey || 'all';
      renderFeedbackMemoModal();
    }
    window.setFeedbackFilter = setFeedbackFilter;

    function addFeedbackMemo() {
      const catEl = document.getElementById('feedbackCategoryInput');
      const txtEl = document.getElementById('feedbackContentInput');
      if (!txtEl) return;
      const content = txtEl.value.trim();
      if (!content) {
        alert('메모 내용을 입력해주세요.');
        txtEl.focus();
        return;
      }
      const category = catEl ? catEl.value : '인수인계';
      const now = new Date();
      const pad = n => String(n).padStart(2, '0');
      const dateStr = `${now.getFullYear()}.${pad(now.getMonth() + 1)}.${pad(now.getDate())} ${pad(now.getHours())}:${pad(now.getMinutes())}`;

      const list = [...loadFeedbackMemos()];
      list.unshift({
        id: 'fb_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6),
        category,
        content,
        done: false,
        createdAt: dateStr
      });
      saveFeedbackMemos(list);
      txtEl.value = '';
      renderFeedbackMemoModal();
    }
    window.addFeedbackMemo = addFeedbackMemo;

    function toggleFeedbackMemoDone(id) {
      const list = loadFeedbackMemos().map(m => m.id === id ? { ...m, done: !m.done } : m);
      saveFeedbackMemos(list);
      renderFeedbackMemoModal();
    }
    window.toggleFeedbackMemoDone = toggleFeedbackMemoDone;

    function editFeedbackMemo(id) {
      window._feedbackEditingId = id;
      renderFeedbackMemoModal();
      setTimeout(() => {
        const inputEl = document.getElementById(`feedbackEditInput_${id}`);
        if (inputEl) {
          inputEl.focus();
          const len = inputEl.value.length;
          inputEl.setSelectionRange(len, len);
        }
      }, 10);
    }
    window.editFeedbackMemo = editFeedbackMemo;

    function saveFeedbackMemoEdit(id) {
      const inputEl = document.getElementById(`feedbackEditInput_${id}`);
      const catEl = document.getElementById(`feedbackEditCategory_${id}`);
      if (!inputEl) return;
      const trimmed = inputEl.value.trim();
      if (!trimmed) {
        alert('메모 내용을 입력해주세요.');
        inputEl.focus();
        return;
      }
      const list = loadFeedbackMemos();
      const updated = list.map(m => m.id === id ? {
        ...m,
        category: catEl ? catEl.value : m.category,
        content: trimmed
      } : m);
      window._feedbackEditingId = null;
      saveFeedbackMemos(updated);
      renderFeedbackMemoModal();
    }
    window.saveFeedbackMemoEdit = saveFeedbackMemoEdit;

    function cancelFeedbackMemoEdit() {
      window._feedbackEditingId = null;
      renderFeedbackMemoModal();
    }
    window.cancelFeedbackMemoEdit = cancelFeedbackMemoEdit;

    function deleteFeedbackMemo(id) {
      if (!confirm('이 메모를 삭제하시겠습니까?')) return;
      if (window._feedbackEditingId === id) window._feedbackEditingId = null;
      const list = loadFeedbackMemos().filter(m => m.id !== id);
      saveFeedbackMemos(list);
      renderFeedbackMemoModal();
    }
    window.deleteFeedbackMemo = deleteFeedbackMemo;

    function renderFeedbackMemoModal() {
      const tabsEl = document.getElementById('feedbackFilterTabs');
      const listEl = document.getElementById('feedbackMemoList');
      const footerEl = document.getElementById('feedbackFooterSummary');
      if (!tabsEl || !listEl) return;

      const all = loadFeedbackMemos();
      const filter = window._feedbackActiveFilter || 'all';
      const pendingCount = all.filter(m => !m.done).length;
      const doneCount = all.filter(m => m.done).length;

      const tabs = [
        { key: 'all', label: `전체 (${all.length})` },
        { key: '인수인계', label: `📌 인수인계 (${all.filter(m => m.category === '인수인계').length})` },
        { key: '추후 반영', label: `🔧 추후 반영 (${all.filter(m => m.category === '추후 반영').length})` },
        { key: '고민·검토', label: `💭 고민·검토 (${all.filter(m => m.category === '고민·검토').length})` },
        { key: 'done', label: `✅ 완료됨 (${doneCount})` }
      ];

      tabsEl.innerHTML = tabs.map(t => {
        const active = filter === t.key;
        return `<button type="button" onclick="window.setFeedbackFilter('${t.key}')" class="px-2.5 py-1 rounded-lg text-xs font-bold transition cursor-pointer ${active ? 'bg-amber-600 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'}">${t.label}</button>`;
      }).join('');

      const filtered = all.filter(m => {
        if (filter === 'all') return true;
        if (filter === 'done') return !!m.done;
        return m.category === filter;
      });

      const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
      const catBadge = (c) => {
        if (c === '인수인계') return 'bg-rose-50 text-rose-700 border-rose-200';
        if (c === '추후 반영') return 'bg-indigo-50 text-indigo-700 border-indigo-200';
        if (c === '고민·검토') return 'bg-purple-50 text-purple-700 border-purple-200';
        return 'bg-slate-100 text-slate-700 border-slate-200';
      };

      if (filtered.length === 0) {
        listEl.innerHTML = '<div class="text-center py-12 text-xs text-slate-400 font-medium">등록된 메모가 없습니다. 위 입력란에서 인수인계나 추후 반영할 내용을 작성해보세요.</div>';
      } else {
        listEl.innerHTML = filtered.map(m => {
          const isEditing = window._feedbackEditingId === m.id;
          if (isEditing) {
            return `
              <div class="p-3.5 rounded-2xl border-2 border-amber-400 bg-amber-50/40 shadow-sm flex flex-col gap-2.5">
                <div class="flex items-center justify-between gap-2 flex-wrap">
                  <div class="flex items-center gap-2">
                    <select id="feedbackEditCategory_${m.id}" class="text-[11px] font-bold px-2 py-1 rounded-lg border border-amber-300 bg-white text-slate-700 focus:outline-none focus:ring-2 focus:ring-amber-400">
                      <option value="인수인계" ${m.category === '인수인계' ? 'selected' : ''}>📌 인수인계</option>
                      <option value="추후 반영" ${m.category === '추후 반영' ? 'selected' : ''}>🔧 추후 반영</option>
                      <option value="고민·검토" ${m.category === '고민·검토' ? 'selected' : ''}>💭 고민·검토</option>
                    </select>
                    <span class="text-[10px] text-slate-400 font-medium">${esc(m.createdAt || '')}</span>
                  </div>
                  <div class="flex items-center gap-1 shrink-0">
                    <button type="button" onclick="window.saveFeedbackMemoEdit('${m.id}')" class="px-2.5 py-1 text-[11px] font-bold text-white bg-amber-600 hover:bg-amber-700 rounded-lg transition cursor-pointer">저장</button>
                    <button type="button" onclick="window.cancelFeedbackMemoEdit()" class="px-2.5 py-1 text-[11px] font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition cursor-pointer">취소</button>
                  </div>
                </div>
                <textarea id="feedbackEditInput_${m.id}" rows="3" onkeydown="if((event.ctrlKey||event.metaKey)&&event.key==='Enter'){event.preventDefault();window.saveFeedbackMemoEdit('${m.id}');}else if(event.key==='Escape'){event.preventDefault();window.cancelFeedbackMemoEdit();}" class="w-full text-xs sm:text-sm p-2.5 rounded-xl border border-amber-300 bg-white text-slate-800 font-medium focus:outline-none focus:ring-2 focus:ring-amber-400 resize-y">${esc(m.content)}</textarea>
                <p class="text-[10px] text-slate-400">Ctrl+Enter로 저장 · Esc로 취소</p>
              </div>
            `;
          }
          return `
            <div class="p-3.5 rounded-2xl border ${m.done ? 'bg-slate-50 border-slate-200 opacity-75' : 'bg-white border-amber-200/80'} shadow-3xs flex items-start justify-between gap-3">
              <div class="flex items-start gap-2.5 min-w-0 flex-1">
                <input type="checkbox" ${m.done ? 'checked' : ''} onchange="window.toggleFeedbackMemoDone('${m.id}')" class="mt-0.5 rounded border-slate-300 text-amber-600 focus:ring-amber-500 w-4 h-4 cursor-pointer shrink-0" title="완료 처리" />
                <div class="min-w-0 flex-1 space-y-1">
                  <div class="flex items-center gap-2 flex-wrap">
                    <span class="text-[10px] font-bold px-2 py-0.5 rounded-full border ${catBadge(m.category)}">${esc(m.category)}</span>
                    <span class="text-[10px] text-slate-400 font-medium">${esc(m.createdAt || '')}</span>
                  </div>
                  <p class="text-xs sm:text-sm text-slate-800 font-medium whitespace-pre-wrap break-words ${m.done ? 'line-through text-slate-400' : ''}">${esc(m.content)}</p>
                </div>
              </div>
              <div class="flex items-center gap-1 shrink-0">
                <button type="button" onclick="window.editFeedbackMemo('${m.id}')" class="px-2 py-1 text-[11px] font-bold text-slate-600 bg-slate-100 hover:bg-slate-200 rounded-lg transition cursor-pointer">수정</button>
                <button type="button" onclick="window.deleteFeedbackMemo('${m.id}')" class="px-2 py-1 text-[11px] font-bold text-rose-600 bg-rose-50 hover:bg-rose-100 rounded-lg transition cursor-pointer">삭제</button>
              </div>
            </div>
          `;
        }).join('');
      }

      if (footerEl) {
        footerEl.textContent = `전체 ${all.length}건 · 미완료 ${pendingCount}건 · 완료 ${doneCount}건`;
      }
    }
    window.renderFeedbackMemoModal = renderFeedbackMemoModal;

    document.addEventListener('DOMContentLoaded', () => {
      updateFeedbackBadge();
      const roadmapDrawer = document.getElementById('workRoadmapModal');
      if (roadmapDrawer) {
        roadmapDrawer.addEventListener('wheel', (e) => {
          const bodyEl = document.getElementById('workRoadmapBody');
          if (!bodyEl || !bodyEl.contains(e.target)) {
            e.preventDefault();
            return;
          }
          const { scrollTop, scrollHeight, clientHeight } = bodyEl;
          const atTop = scrollTop <= 0 && e.deltaY < 0;
          const atBottom = scrollTop + clientHeight >= scrollHeight - 1 && e.deltaY > 0;
          if (scrollHeight <= clientHeight || atTop || atBottom) {
            e.preventDefault();
          }
        }, { passive: false });
      }
    });

    // ==========================================
    // WORK ROADMAP MODAL (담당자 업무 가이드 & 체크리스트)
    // ==========================================
    const ROADMAP_STORAGE_KEY = 'sg_curriculum_roadmap_checklist';

    function getRoadmapChecklistMap() {
      const acadYear = MultiState?.activeAcademicYear || '2027학년도';
      if (!MultiState.roadmapChecklistByAcademicYear || typeof MultiState.roadmapChecklistByAcademicYear !== 'object') {
        try {
          const raw = localStorage.getItem(ROADMAP_STORAGE_KEY);
          if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && typeof parsed === 'object') {
              MultiState.roadmapChecklistByAcademicYear = parsed;
            }
          }
        } catch (e) {}
      }
      if (!MultiState.roadmapChecklistByAcademicYear || typeof MultiState.roadmapChecklistByAcademicYear !== 'object') {
        MultiState.roadmapChecklistByAcademicYear = {};
      }
      if (!MultiState.roadmapChecklistByAcademicYear[acadYear] || typeof MultiState.roadmapChecklistByAcademicYear[acadYear] !== 'object') {
        MultiState.roadmapChecklistByAcademicYear[acadYear] = {};
      }
      return MultiState.roadmapChecklistByAcademicYear[acadYear];
    }

    function saveRoadmapChecklistState() {
      try {
        localStorage.setItem(ROADMAP_STORAGE_KEY, JSON.stringify(MultiState.roadmapChecklistByAcademicYear || {}));
      } catch (e) {}
      if (typeof saveAllState === 'function') {
        try { saveAllState(); } catch (e) {}
      } else if (typeof saveMultiStateToStorage === 'function') {
        try { saveMultiStateToStorage(); } catch (e) {}
      }
    }

    function getRoadmapAutoSignals() {
      const acadYear = MultiState?.activeAcademicYear || '2027학년도';
      const activeDate = MultiState?.activeYear || '2027.10.11.';
      const targetGrade = (MultiState?.activeGrade && MultiState.activeGrade !== '전체')
        ? MultiState.activeGrade
        : (MultiState?._lastActiveGrade === '3학년' ? '3학년' : '2학년');

      const gradeState = MultiState?.data?.[acadYear]?.[activeDate]?.[targetGrade] || AppState || {};
      const neisObj = MultiState?.neisCurriculumsByAcademicYear?.[acadYear]?.[targetGrade];
      const hasNeis = Boolean(neisObj && Array.isArray(neisObj.subjects) && neisObj.subjects.length > 0);
      const hasPrior = Boolean(
        (gradeState.priorData && Object.keys(gradeState.priorData).length > 0) ||
        (MultiState?.creditAuditStudents?.[targetGrade]?.length > 0)
      );
      const studentsCount = Array.isArray(gradeState.students) ? gradeState.students.length : 0;
      const hasSurvey = studentsCount > 0;

      const closedCount = (gradeState.closedSubjects?.[1]?.length || 0) + (gradeState.closedSubjects?.[2]?.length || 0);
      const openedCount = (gradeState.openedConfirmedSubjects?.[1]?.length || 0) + (gradeState.openedConfirmedSubjects?.[2]?.length || 0);
      const hasStep1Decision = (closedCount + openedCount) > 0;

      const plan1 = gradeState.currentPlans?.[1] || (gradeState.currentSemester === 1 ? gradeState.currentPlan : null);
      const plan2 = gradeState.currentPlans?.[2] || (gradeState.currentSemester === 2 ? gradeState.currentPlan : null);
      const hasPlan1 = Boolean(plan1 && Array.isArray(plan1.groups) && plan1.groups.length > 0);
      const hasPlan2 = Boolean(plan2 && Array.isArray(plan2.groups) && plan2.groups.length > 0);
      const savedCount = Array.isArray(gradeState.savedPlans) ? gradeState.savedPlans.length : 0;

      const catsCount = Array.isArray(MultiState?.sharedSubjectGroups?.categories) ? MultiState.sharedSubjectGroups.categories.length : 0;
      const hasStep3Result = Boolean(
        (MultiState?.step3ValidationResultsByAcademicYear?.[acadYear]) ||
        MultiState?.step3LastValidationResult
      );

      const allCurr = Array.isArray(MultiState?.curriculumByAcademicYear?.[acadYear]) ? MultiState.curriculumByAcademicYear[acadYear] : [];
      const unassignedCount = allCurr.filter(c =>
        c && c.status !== '폐강' &&
        (!c.teacher || !String(c.teacher).trim() || ['미지정', '미배정', '-', '없음'].includes(String(c.teacher).trim()))
      ).length;

      return {
        acadYear,
        activeDate,
        targetGrade,
        hasNeis,
        hasPrior,
        hasSurvey,
        studentsCount,
        hasStep1Decision,
        closedCount,
        openedCount,
        hasPlan1,
        hasPlan2,
        savedCount,
        catsCount,
        hasStep3Result,
        allCurrCount: allCurr.length,
        unassignedCount
      };
    }

    function buildRoadmapSteps(sig) {
      const prepReadyCount = [sig.hasNeis, sig.hasPrior, sig.hasSurvey].filter(Boolean).length;
      const prepBadge = prepReadyCount === 3
        ? { text: '준비 완료 (3/3)', cls: 'bg-emerald-100 text-emerald-800 border-emerald-300' }
        : (prepReadyCount > 0
          ? { text: `진행 중 (${prepReadyCount}/3)`, cls: 'bg-amber-100 text-amber-800 border-amber-300' }
          : { text: '대기', cls: 'bg-slate-100 text-slate-600 border-slate-300' });

      const step1Badge = !sig.hasSurvey
        ? { text: '대기 (조사파일 필요)', cls: 'bg-slate-100 text-slate-600 border-slate-300' }
        : (sig.hasStep1Decision
          ? { text: `개설 ${sig.openedCount} · 폐강 ${sig.closedCount}`, cls: 'bg-emerald-100 text-emerald-800 border-emerald-300' }
          : { text: `수강생 ${sig.studentsCount}명 로드됨`, cls: 'bg-sky-100 text-sky-800 border-sky-300' });

      const planReadyCount = [sig.hasPlan1, sig.hasPlan2].filter(Boolean).length;
      const step2Badge = planReadyCount === 2
        ? { text: `1·2학기 배치 완료 (저장 ${sig.savedCount}안)`, cls: 'bg-emerald-100 text-emerald-800 border-emerald-300' }
        : (planReadyCount === 1
          ? { text: `1개 학기 배치 중 (저장 ${sig.savedCount}안)`, cls: 'bg-amber-100 text-amber-800 border-amber-300' }
          : { text: '대기', cls: 'bg-slate-100 text-slate-600 border-slate-300' });

      const step3Badge = sig.hasStep3Result
        ? { text: `점검 이력 있음 (교과군 ${sig.catsCount}개)`, cls: 'bg-emerald-100 text-emerald-800 border-emerald-300' }
        : (sig.catsCount > 0
          ? { text: `교과군 ${sig.catsCount}개 설정됨`, cls: 'bg-sky-100 text-sky-800 border-sky-300' }
          : { text: '대기', cls: 'bg-slate-100 text-slate-600 border-slate-300' });

      const workloadBadge = sig.allCurrCount === 0
        ? { text: '대기 (기초데이터 필요)', cls: 'bg-slate-100 text-slate-600 border-slate-300' }
        : (sig.unassignedCount === 0
          ? { text: `교사 배정 완료 (${sig.allCurrCount}건)`, cls: 'bg-emerald-100 text-emerald-800 border-emerald-300' }
          : { text: `미배정 ${sig.unassignedCount}건 / 총 ${sig.allCurrCount}건`, cls: 'bg-amber-100 text-amber-800 border-amber-300' });

      return [
        {
          id: 'step0',
          num: '1단계',
          title: '기초 편제 정비 및 사전 데이터 구축',
          subtitle: '수강신청 조사 전, 기준 편성표와 기이수·편성 사전 데이터를 등록합니다.',
          badge: prepBadge,
          color: 'sky',
          navLabel: '등록 영역으로 이동',
          navAction: 'upload',
          tip: '나이스 편성표에서 [공통]으로 분류된 과목은 3단계 이수 점검에서 자동 검증제외될 수 있으니 [교과군 설정]에서 미리 확인하세요.',
          items: [
            { id: 's0_neis', label: '입학생교육과정 편성표(.xlsx) 업로드', path: 'NEIS-교육과정-입학생교육과정', autoDone: sig.hasNeis },
            { id: 's0_prior', label: '1학기 교과학습발달상황 + 2학기 학생편성현황 등록', autoDone: sig.hasPrior },
            { id: 's0_cat_rule', label: '3단계 [교과군 설정] 및 필수 이수 조건(학점/과목 수) 기준 확인', autoDone: sig.catsCount > 0 }
          ]
        },
        {
          id: 'step1',
          num: '2단계',
          title: '수강신청 1. 과목의 폐강',
          subtitle: '폐강 기준에 해당하는 과목을 안내하고, 이의가 없으면 폐강 처리합니다.',
          badge: step1Badge,
          color: 'blue',
          navLabel: '1단계로 이동',
          navAction: 'step1',
          prep: '1차 수강신청 조사 결과 엑셀(.xlsx), 교과 협의회용 개설·폐강 기준 인원',
          tip: '과목 대조 일치화 시 학기·학년이 다른 동일 과목이 섞이지 않도록 주의하세요. [폐강 확정] 체크 시 2단계 그룹에서도 자동 삭제됩니다.',
          items: [
            { id: 's1_survey', label: '수강신청 조사 결과 엑셀 업로드 및 미신청자·중복 신청자 확인', autoDone: sig.hasSurvey },
            { id: 's1_harmonize', label: '입학생 교육과정 vs 업로드 데이터 과목 대조 일치화 완료' },
            { id: 's1_close', label: '1·2학기 수강 인원 확인, 폐강 후보 검토 및 [개설·폐강 현황표] 출력', autoDone: sig.closedCount > 0 }
          ]
        },
        {
          id: 'step2',
          num: '3단계',
          title: '수강신청 2. 과목의 확정',
          subtitle: '과목을 확정하고 수강신청을 합니다. 여기서도 폐강 과목이 발생할 수 있습니다.',
          badge: step3Badge,
          color: 'purple',
          navLabel: '3단계로 이동',
          navAction: 'step3',
          prep: '교과 협의 결과, 폐강 과목 선택 학생 재조사(변경) 내역',
          tip: '학생 개인별 예외는 이수 점검 표의 [편집]에서, 과목 전체 제외는 [교과군 설정]의 [검증제외]에서 관리합니다.',
          items: [
            { id: 's2_confirm', label: '1단계 [개설 확정] / [폐강 확정] 최종 체크 및 변경 수강신청 반영', autoDone: sig.hasStep1Decision },
            { id: 's2_audit', label: '3단계 [교과 이수 점검] 실행 및 미충족·예외 학생 확인', autoDone: sig.hasStep3Result },
            { id: 's2_matrix', label: '최종 확정 과목 기준 1단계 매트릭스·현황표 확인' }
          ]
        },
        {
          id: 'step3',
          num: '4단계',
          title: '수강신청 3. 그룹핑',
          subtitle: '확정된 선택과목을 바탕으로 그룹을 편성합니다.',
          badge: step2Badge,
          color: 'indigo',
          navLabel: '2단계로 이동',
          navAction: 'step2',
          tip: '인원이 많은 과목은 [분반] 또는 [고정] 설정 후 시뮬레이션하고, 남은 소수 충돌은 학생별 시간표에서 [추천/수동 변경]으로 해소하세요.',
          itemsTitle: '점검 사항',
          items: [
            { id: 's3_sim', label: '함께 그룹핑이 불가능한 과목(학생 진로, 담당 교사 등)' },
            { id: 's3_conflict', label: '함께 그룹핑해야 하는 과목' },
            { id: 's3_save_export', label: '분반이 필요한 과목 함께 그룹핑할 필요가 있는 과목' }
          ]
        },
        {
          id: 'step4',
          num: '5단계',
          title: '수강신청 4. 조정 및 최종 확정',
          subtitle: '전학년 반 구분과 담당 교사를 배정해 시수 균형을 맞추고 최종 백업·인수인계합니다.',
          badge: workloadBadge,
          color: 'teal',
          navLabel: '전체 시수종합 이동',
          navAction: 'workload',
          prep: '학년별 학급 수 확정안, 교원별 담당 과목·시수 배정안',
          tip: '[반 구분 설정]을 다시 실행하면 지정과목의 기존 분반이 학급 수 기준으로 재계산되므로, 최종 조정 후에는 행 배지를 클릭해 개별 수정하세요.',
          items: [
            { id: 's4_div', label: '전체 시수종합에서 학년별 학급 수 및 [반 구분 설정] 정리' },
            { id: 's4_teacher', label: '전학년 과목별 담당 교사 배정 및 교사별 총 시수·평균 시수 점검', autoDone: sig.allCurrCount > 0 && sig.unassignedCount === 0 },
            { id: 's4_backup', label: '상단 [작업 저장(.json)] 최종 백업 및 [피드백] 인수인계 메모 기록' }
          ]
        }
      ];
    }

    function renderWorkRoadmapModal() {
      const bodyEl = document.getElementById('workRoadmapBody');
      if (!bodyEl) return;

      const sig = getRoadmapAutoSignals();
      const steps = buildRoadmapSteps(sig);

      const ctxBadge = document.getElementById('roadmapContextBadge');
      if (ctxBadge) {
        ctxBadge.textContent = `${sig.acadYear} · ${sig.targetGrade} (${sig.activeDate})`;
      }

      const colorMap = {
        sky: 'border-sky-200 bg-sky-50/40',
        blue: 'border-blue-200 bg-blue-50/40',
        indigo: 'border-indigo-200 bg-indigo-50/40',
        purple: 'border-purple-200 bg-purple-50/40',
        teal: 'border-teal-200 bg-teal-50/40'
      };
      const numBadgeMap = {
        sky: 'bg-sky-600 text-white',
        blue: 'bg-blue-600 text-white',
        indigo: 'bg-indigo-600 text-white',
        purple: 'bg-purple-600 text-white',
        teal: 'bg-teal-600 text-white'
      };

      bodyEl.innerHTML = steps.map(step => {
        const itemsHtml = step.items.map((item, idx) => {
          const autoTag = item.autoDone
            ? '<span class="ml-1.5 inline-flex items-center justify-center w-4 h-4 rounded-full text-[10px] font-black bg-emerald-100 text-emerald-700 border border-emerald-200 align-middle" title="데이터 확인됨">✓</span>'
            : '';
          const pathTag = item.path
            ? `<span class="px-2 py-0.5 rounded-md text-[10px] font-bold bg-slate-100 text-slate-600 border border-slate-200 shrink-0">${item.path}</span>`
            : '';

          return `
            <div class="flex items-start justify-between gap-2 text-xs leading-relaxed text-slate-700">
              <div class="flex items-start gap-2 min-w-0">
                <span class="mt-0.5 w-4 h-4 rounded-full bg-slate-100 border border-slate-300 text-slate-700 text-[10px] font-black flex items-center justify-center shrink-0">${idx + 1}</span>
                <span class="font-medium">${item.label}${autoTag}</span>
              </div>
              ${pathTag}
            </div>
          `;
        }).join('');

        return `
          <div class="rounded-2xl border ${colorMap[step.color] || 'border-slate-200 bg-white'} p-4 shadow-2xs space-y-2.5">
            <div class="flex flex-wrap items-start justify-between gap-2">
              <div class="flex items-start gap-2.5">
                <span class="px-2.5 py-1 rounded-lg text-[11px] font-black ${numBadgeMap[step.color] || 'bg-slate-700 text-white'} shrink-0 shadow-2xs">${step.num}</span>
                <div>
                  <div class="flex items-center gap-2 flex-wrap">
                    <h4 class="text-sm font-black text-slate-800">${step.title}</h4>
                    <span class="text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${step.badge.cls}">${step.badge.text}</span>
                  </div>
                  <p class="text-xs text-slate-600 mt-0.5">${step.subtitle}</p>
                </div>
              </div>
            </div>

            ${step.prep ? `
            <div class="px-3 py-2 rounded-xl bg-white/95 border border-slate-200/90 text-[11px] text-slate-600 flex items-start gap-1.5">
              <span class="shrink-0">📦</span>
              <span><strong class="text-slate-800">준비 사항:</strong> ${step.prep}</span>
            </div>
            ` : ''}

            <div class="px-3 py-2.5 rounded-xl bg-white/95 border border-slate-200/90 space-y-1.5">
              <div class="text-[11px] font-extrabold text-slate-800 flex items-center gap-1">
                <span>📋</span>
                <span>${step.itemsTitle || '주요 작업 설명'}</span>
              </div>
              <div class="space-y-1.5 pl-0.5">
                ${itemsHtml}
              </div>
            </div>

            <div class="px-3 py-2 rounded-xl bg-amber-50/75 border border-amber-200/80 text-[11px] text-amber-950 flex items-start gap-1.5">
              <span class="shrink-0">⚠️</span>
              <span><strong class="text-amber-900">유의 사항:</strong> ${step.tip}</span>
            </div>
          </div>
        `;
      }).join('');
    }

    window.openWorkRoadmapModal = function() {
      const drawer = document.getElementById('workRoadmapModal');
      if (!drawer) return;
      renderWorkRoadmapModal();
      drawer.classList.remove('translate-x-full');
      drawer.classList.add('translate-x-0');
      const arrow = document.getElementById('workRoadmapEdgeArrow');
      if (arrow) arrow.textContent = '▶';
    };

    window.closeWorkRoadmapModal = function() {
      const drawer = document.getElementById('workRoadmapModal');
      if (!drawer) return;
      drawer.classList.remove('translate-x-0');
      drawer.classList.add('translate-x-full');
      const arrow = document.getElementById('workRoadmapEdgeArrow');
      if (arrow) arrow.textContent = '◀';
    };

    window.toggleWorkRoadmapDrawer = function() {
      const drawer = document.getElementById('workRoadmapModal');
      if (!drawer) return;
      const isOpen = drawer.classList.contains('translate-x-0');
      if (isOpen) {
        window.closeWorkRoadmapModal();
      } else {
        window.openWorkRoadmapModal();
      }
    };

    window.toggleRoadmapChecklistItem = function(itemId, isChecked) {
      if (!itemId) return;
      const map = getRoadmapChecklistMap();
      map[itemId] = Boolean(isChecked);
      saveRoadmapChecklistState();
      renderWorkRoadmapModal();
    };

    window.resetRoadmapChecklist = function() {
      const acadYear = MultiState?.activeAcademicYear || '2027학년도';
      if (!confirm(`${acadYear} 업무 로드맵의 수동 체크 표시를 초기화하시겠습니까?\n(현재 데이터에서 자동 감지되는 항목은 유지됩니다.)`)) return;
      if (!MultiState.roadmapChecklistByAcademicYear) MultiState.roadmapChecklistByAcademicYear = {};
      MultiState.roadmapChecklistByAcademicYear[acadYear] = {};
      saveRoadmapChecklistState();
      renderWorkRoadmapModal();
    };

    window.navigateFromRoadmap = function(actionType) {
      if (actionType === 'upload') {
        if (typeof window.switchStepView === 'function') window.switchStepView(1);
        const uploadEl = document.getElementById('uploadSection');
        if (uploadEl) uploadEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
      } else if (actionType === 'step1') {
        if (typeof window.switchStepView === 'function') window.switchStepView(1);
      } else if (actionType === 'step2') {
        if (typeof window.switchStepView === 'function') window.switchStepView(2);
      } else if (actionType === 'step3') {
        if (typeof window.switchStepView === 'function') window.switchStepView(3);
      } else if (actionType === 'workload') {
        if (typeof window.switchAcademicContext === 'function') {
          window.switchAcademicContext(MultiState.activeYear, '전체');
        }
      }
      renderWorkRoadmapModal();
    };

    // ==========================================