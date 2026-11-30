import React, { useEffect, useRef, useState } from 'react';
import { ArrowUpRight, Check, Copy, RefreshCw, Trophy, X } from 'lucide-react';
import type { CityComputed, FacilityPoint, LensId } from '../types/civ';
import { PROVINCE_META } from '../data/rules';
import { useNativeDialog } from '../utils/useModalFocus';

interface QuizModalProps {
  cities: CityComputed[];
  facilities: FacilityPoint[];
  onJumpToCity: (cityId: string, lens?: LensId) => void;
  onClose: () => void;
}

interface QuizQuestion {
  id: string;
  category: string;
  prompt: string;
  lens: LensId;
  correctCityId: string;
  options: Array<{ cityId: string; label: string; sub: string; metricText: string }>;
  explanation: string;
}

function buildQuizQuestions(cities: CityComputed[], _facilities: FacilityPoint[], seed: number): QuizQuestion[] {
  if (cities.length === 0) return [];
  const pickDistractors = (
    sorted: CityComputed[],
    winner: CityComputed,
    formatVal: (c: CityComputed) => string
  ) => {
    const pool = sorted.filter((c) => c.id !== winner.id).slice(0, 12);
    const chosen: CityComputed[] = [winner];
    for (let i = 0; i < pool.length && chosen.length < 4; i++) {
      const idx = (seed * 3 + i * 5) % pool.length;
      const cand = pool[idx];
      if (!chosen.some((x) => x.id === cand.id)) {
        chosen.push(cand);
      }
    }
    for (const cand of pool) {
      if (chosen.length >= 4) break;
      if (!chosen.some((x) => x.id === cand.id)) chosen.push(cand);
    }
    // 결정적 셔플
    const ordered = chosen
      .map((c, idx) => ({ c, key: (c.id.charCodeAt(0) * 17 + seed * 31 + idx * 13) % 97 }))
      .sort((a, b) => a.key - b.key)
      .map((x) => x.c);

    return ordered.map((c) => ({
      cityId: c.id,
      label: c.name,
      sub: PROVINCE_META[c.province].shortName,
      metricText: formatVal(c),
    }));
  };

  const byGrdpPc = [...cities].sort((a, b) => b.grdpPerCapitaManwon - a.grdpPerCapitaManwon);
  const byMfg = [...cities].sort((a, b) => b.shares.manufacturing - a.shares.manufacturing);
  const byIncome = [...cities].sort((a, b) => b.avgIncomeManwon - a.avgIncomeManwon);
  const byLife = [...cities].sort((a, b) => b.lifeExpectancy - a.lifeExpectancy);
  const byAging = [...cities].sort((a, b) => b.agingRate - a.agingRate);
  const byPower = [...cities].sort((a, b) => b.powerCapacityMw - a.powerCapacityMw);
  const byDegree = [...cities].sort((a, b) => b.collegeDegreePct - a.collegeDegreePct);

  const allQuestions: QuizQuestion[] = [
    {
      id: 'grdp_pc',
      category: '경제 · Gold',
      prompt: '대한민국 161개 시·군 중 1인당 GRDP가 가장 높은 도시는?',
      lens: 'grdp_per_capita',
      correctCityId: byGrdpPc[0].id,
      options: pickDistractors(byGrdpPc, byGrdpPc[0], (c) => `${c.grdpPerCapitaManwon.toLocaleString('ko-KR')}만원`),
      explanation: `${byGrdpPc[0].name}은(는) 1인당 GRDP ${byGrdpPc[0].grdpPerCapitaManwon.toLocaleString('ko-KR')}만원으로 전국 1위입니다.`,
    },
    {
      id: 'mfg',
      category: '산업 · Production',
      prompt: '전체 종사자 중 제조업 비중이 가장 높은 산업 도시는?',
      lens: 'manufacturing_share',
      correctCityId: byMfg[0].id,
      options: pickDistractors(byMfg, byMfg[0], (c) => `${c.shares.manufacturing.toFixed(1)}%`),
      explanation: `${byMfg[0].name}은(는) 제조업 종사자 비중 ${byMfg[0].shares.manufacturing.toFixed(1)}%로 전국 최상위입니다.`,
    },
    {
      id: 'income',
      category: '소득 · Income',
      prompt: '평균 근로소득(연말정산 기준)이 가장 높은 도시는?',
      lens: 'income',
      correctCityId: byIncome[0].id,
      options: pickDistractors(byIncome, byIncome[0], (c) => `${c.avgIncomeManwon.toLocaleString('ko-KR')}만원`),
      explanation: `${byIncome[0].name}은(는) 평균 근로소득 ${byIncome[0].avgIncomeManwon.toLocaleString('ko-KR')}만원으로 1위입니다.`,
    },
    {
      id: 'life',
      category: '보건 · Health',
      prompt: '출생 시 기대수명이 가장 높은 도시는?',
      lens: 'health',
      correctCityId: byLife[0].id,
      options: pickDistractors(byLife, byLife[0], (c) => `${c.lifeExpectancy.toFixed(1)}세`),
      explanation: `${byLife[0].name}의 기대수명은 ${byLife[0].lifeExpectancy.toFixed(1)}세입니다.`,
    },
    {
      id: 'power',
      category: '에너지 · Power Grid',
      prompt: '발전 설비용량(MW)이 가장 크게 집중된 시·군은?',
      lens: 'power_capacity',
      correctCityId: byPower[0].id,
      options: pickDistractors(byPower, byPower[0], (c) => `${c.powerCapacityMw.toLocaleString('ko-KR')} MW`),
      explanation: `${byPower[0].name}은(는) 총 ${byPower[0].powerCapacityMw.toLocaleString('ko-KR')} MW 설비를 보유한 핵심 발전 거점입니다.`,
    },
    {
      id: 'degree',
      category: '학위 · Science',
      prompt: '25세 이상 인구 중 전문대졸·대졸 이상 학위 비중이 가장 높은 도시는?',
      lens: 'education',
      correctCityId: byDegree[0].id,
      options: pickDistractors(byDegree, byDegree[0], (c) => `${c.collegeDegreePct.toFixed(1)}%`),
      explanation: `${byDegree[0].name}은(는) 전문대졸·대졸 이상 비중 ${byDegree[0].collegeDegreePct.toFixed(1)}%로 전국 1위입니다.`,
    },
    {
      id: 'aging',
      category: '인구 · Demographics',
      prompt: '65세 이상 고령 인구 비율이 가장 높은 지역은?',
      lens: 'aging_rate',
      correctCityId: byAging[0].id,
      options: pickDistractors(byAging, byAging[0], (c) => `${c.agingRate.toFixed(1)}%`),
      explanation: `${byAging[0].name}은(는) 65세 이상 고령화율 ${byAging[0].agingRate.toFixed(1)}%로 전국에서 가장 높습니다.`,
    },
  ];

  // 시드에 따라 5문제 선택
  const start = seed % allQuestions.length;
  const picked: QuizQuestion[] = [];
  for (let i = 0; i < 5; i++) {
    picked.push(allQuestions[(start + i) % allQuestions.length]);
  }
  return picked;
}

export const QuizModal: React.FC<QuizModalProps> = ({
  cities,
  facilities,
  onJumpToCity,
  onClose,
}) => {
  const dialogRef = useNativeDialog();
  const [seed, setSeed] = useState(0);
  const [questions, setQuestions] = useState<QuizQuestion[]>(() =>
    buildQuizQuestions(cities, facilities, 0)
  );
  const [currentIdx, setCurrentIdx] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({});
  const [copied, setCopied] = useState(false);
  const copyTimerRef = useRef<number | null>(null);

  useEffect(() => {
    return () => {
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
    };
  }, []);

  const current = questions[currentIdx];
  const chosenId = current ? answers[current.id] : undefined;
  const isFinished = Object.keys(answers).length === questions.length;
  const score = questions.filter((q) => answers[q.id] === q.correctCityId).length;

  const handleSelect = (cityId: string) => {
    if (!current || chosenId) return;
    setAnswers((prev) => ({ ...prev, [current.id]: cityId }));
  };

  const handleRestart = () => {
    const nextSeed = seed + 1;
    setSeed(nextSeed);
    setQuestions(buildQuizQuestions(cities, facilities, nextSeed));
    setCurrentIdx(0);
    setAnswers({});
    setCopied(false);
  };

  const handleCopyResult = async () => {
    const marks = questions.map((q) => (answers[q.id] === q.correctCityId ? '🟩' : '🟥')).join('');
    const text = `KoreaCiv 대한민국 문명 퀴즈 ${score}/${questions.length}\n${marks}\n${window.location.origin}${window.location.pathname}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopied(true);
      if (copyTimerRef.current !== null) {
        window.clearTimeout(copyTimerRef.current);
      }
      copyTimerRef.current = window.setTimeout(() => {
        setCopied(false);
        copyTimerRef.current = null;
      }, 2000);
    } catch {
      // 클립보드 권한 불가 시 무시
    }
  };

  return (
    <dialog
      ref={dialogRef}
      aria-label="KoreaCiv 대한민국 문명 퀴즈"
      onCancel={(e) => {
        e.preventDefault();
        onClose();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-40 m-0 h-screen max-h-none w-screen max-w-none border-0 bg-[#040A12]/74 p-4 text-inherit backdrop-blur-xs open:flex open:items-center open:justify-center backdrop:bg-transparent focus:outline-none"
    >
      <div className="flex max-h-[90vh] w-[min(560px,95vw)] flex-col overflow-hidden rounded border border-[#293D54] bg-[#0D1927]">
        {/* 헤더 */}
        <div className="flex items-center justify-between border-b border-[#1E2F42] px-5 py-3.5">
          <div>
            <h2 className="font-display flex items-center gap-2 text-lg font-bold text-[#F5E9C8]">
              <Trophy className="h-4 w-4 text-[#D4A84B]" />
              <span>대한민국 문명 퀴즈</span>
            </h2>
            <p className="text-xs text-[#8FA4B8]">
              실제 161개 시·군 공공통계로 푸는 5문제
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="퀴즈 닫기"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded border border-[#26394E] bg-[#122233] text-[#9BB0C4] hover:border-[#D4A84B]/60 hover:text-[#E8E6DF]"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* 진행 표시 */}
        <div className="flex items-center justify-between border-b border-[#1A293B] bg-[#0A141F] px-5 py-2 text-xs">
          <div className="flex items-center gap-1.5">
            {questions.map((q, i) => {
              const ans = answers[q.id];
              const color = !ans
                ? i === currentIdx
                  ? 'bg-[#D4A84B]'
                  : 'bg-[#223449]'
                : ans === q.correctCityId
                  ? 'bg-[#57C27B]'
                  : 'bg-[#E06868]';
              return (
                <button
                  key={q.id}
                  type="button"
                  onClick={() => setCurrentIdx(i)}
                  aria-label={`${i + 1}번 문제`}
                  className={`h-2 w-7 cursor-pointer rounded-xs transition-colors ${color}`}
                />
              );
            })}
          </div>
          <span className="font-mono-num text-[#9BB0C4]">
            {currentIdx + 1} / {questions.length} · 점수 {score}
          </span>
        </div>

        {/* 본문 */}
        {current && (
          <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-5">
            <div>
              <span className="inline-block rounded bg-[#16273B] px-2 py-0.5 text-[11px] font-medium text-[#D4A84B]">
                {current.category}
              </span>
              <h3 className="mt-2 text-base font-semibold leading-snug text-[#F3ECD6]">
                {current.prompt}
              </h3>
            </div>

            <div className="grid gap-2 sm:grid-cols-2">
              {current.options.map((opt) => {
                const isCorrect = opt.cityId === current.correctCityId;
                const isSelected = chosenId === opt.cityId;
                let cls =
                  'border-[#23364B] bg-[#101F30] text-[#E8E6DF] hover:border-[#D4A84B]/60 hover:bg-[#15283D]';
                if (chosenId) {
                  if (isCorrect) {
                    cls = 'border-[#57C27B] bg-[#133325] text-[#C8F7D4]';
                  } else if (isSelected) {
                    cls = 'border-[#E06868] bg-[#361922] text-[#FAD0D0]';
                  } else {
                    cls = 'border-[#1B2B3D] bg-[#0B1623] text-[#7D93A8] opacity-75';
                  }
                }
                return (
                  <button
                    key={opt.cityId}
                    type="button"
                    disabled={Boolean(chosenId)}
                    onClick={() => handleSelect(opt.cityId)}
                    className={`flex cursor-pointer items-center justify-between rounded border px-3.5 py-2.5 text-left transition-colors disabled:cursor-default ${cls}`}
                  >
                    <div>
                      <div className="text-sm font-semibold">{opt.label}</div>
                      <div className="text-[11px] opacity-75">{opt.sub}</div>
                    </div>
                    {chosenId && (
                      <span className="font-mono-num text-xs font-semibold">
                        {opt.metricText}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>

            {chosenId && (
              <div className="rounded border border-[#22354A] bg-[#0A141F] p-3.5 text-xs">
                <p className="leading-relaxed text-[#DCE4EC]">{current.explanation}</p>
                <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onJumpToCity(current.correctCityId, current.lens);
                      onClose();
                    }}
                    className="inline-flex cursor-pointer items-center gap-1 text-[#67D4E8] hover:underline"
                  >
                    <span>지도에서 정답 도시 보기</span>
                    <ArrowUpRight className="h-3.5 w-3.5" />
                  </button>
                  {currentIdx < questions.length - 1 ? (
                    <button
                      type="button"
                      onClick={() => setCurrentIdx((i) => i + 1)}
                      className="cursor-pointer rounded bg-[#D4A84B] px-3.5 py-1.5 text-xs font-semibold text-[#0B1622] hover:bg-[#E4BC63]"
                    >
                      다음 문제
                    </button>
                  ) : null}
                </div>
              </div>
            )}

            {isFinished && (
              <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#1E2F42] pt-3.5">
                <div className="text-sm font-semibold text-[#F5D684]">
                  최종 점수: {score} / {questions.length}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => void handleCopyResult()}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded border border-[#2C4057] bg-[#132234] px-3 py-1.5 text-xs font-medium text-[#DCE4EC] hover:border-[#D4A84B]/60 hover:text-[#F5D684]"
                  >
                    {copied ? <Check className="h-3.5 w-3.5 text-[#57C27B]" /> : <Copy className="h-3.5 w-3.5" />}
                    <span>{copied ? '결과 복사됨' : '결과 공유 복사'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleRestart}
                    className="inline-flex cursor-pointer items-center gap-1.5 rounded bg-[#D4A84B] px-3 py-1.5 text-xs font-semibold text-[#0B1622] hover:bg-[#E4BC63]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>새 문제 풀기</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </dialog>
  );
};
