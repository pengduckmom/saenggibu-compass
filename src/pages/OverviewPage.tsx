// 반 전체 현황표 (PRD 4.11): 학생별 역량 수준·진로 일관성·상태·최근 상담일. 정렬·필터, A4 가로 인쇄, CSV 내보내기
import { useLiveQuery } from "dexie-react-hooks";
import Papa from "papaparse";
import { useState } from "react";
import { Link, useParams } from "react-router-dom";
import { COMPETENCY_LABELS } from "../data/criteria";
import { Button, Select } from "../components/ui";
import { db } from "../lib/db";
import { LEVEL_LABELS, STATUS_LABELS } from "../lib/labels";
import type { Analysis, Competency, StudentStatus } from "../lib/types";
import NotFoundPage from "./NotFoundPage";

const COMPS: Competency[] = ["academic", "career", "community"];
type Level = 1 | 2 | 3 | 4;
type Row = {
  id: string;
  number: number;
  name: string;
  career: string;
  levels: Partial<Record<Competency, Level>>;
  consistency: string;
  status: StudentStatus;
  lastCounsel: string;
};
type SortKey = "number" | "name" | Competency | "status" | "lastCounsel";

/** 역량별 수준: 그 역량 항목들의 평균을 반올림 */
function levelsOf(a?: Analysis) {
  const out: Row["levels"] = {};
  for (const comp of COMPS) {
    const ls =
      a?.competencies
        .filter((c) => c.competency === comp)
        .map((c) => c.level) ?? [];
    if (ls.length)
      out[comp] = Math.round(
        ls.reduce((s, l) => s + l, 0) / ls.length,
      ) as Level;
  }
  return out;
}

const LEVEL_COLOR: Record<Level, string> = {
  1: "text-level-1",
  2: "text-level-2",
  3: "text-level-3",
  4: "text-level-4 font-bold",
};
const STATUS_ORDER: StudentStatus[] = [
  "empty",
  "entered",
  "analyzed",
  "confirmed",
];
const todayStr = () => new Date().toLocaleDateString("sv-SE");

type SortState = { key: SortKey; desc: boolean };
function Th({
  k,
  sort,
  onSort,
  children,
  className = "",
}: {
  k: SortKey;
  sort: SortState;
  onSort: (k: SortKey) => void;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <th
      className={`border border-stone-300 bg-navy-50 px-2 py-1.5 text-left font-semibold text-navy-900 ${className}`}
    >
      <button
        type="button"
        onClick={() => onSort(k)}
        className="w-full text-left print:pointer-events-none"
      >
        {children}
        <span className="ml-0.5 text-xs text-stone-400 print:hidden">
          {sort.key === k ? (sort.desc ? "▼" : "▲") : "↕"}
        </span>
      </button>
    </th>
  );
}

export default function OverviewPage() {
  const { classroomId = "" } = useParams();
  const data = useLiveQuery(async () => {
    const classroom = await db.classrooms.get(classroomId);
    if (!classroom) return { classroom };
    const students = await db.students
      .where("classroomId")
      .equals(classroomId)
      .toArray();
    const rows: Row[] = await Promise.all(
      students.map(async (s) => {
        const a = (
          await db.analyses.where("studentId").equals(s.id).sortBy("createdAt")
        ).at(-1);
        const logs = await db.counselLogs
          .where("studentId")
          .equals(s.id)
          .sortBy("date");
        return {
          id: s.id,
          number: s.number,
          name: s.realName,
          career: s.desiredCareer ?? "",
          levels: levelsOf(a),
          consistency: a?.careerConsistency ?? "",
          status: s.status,
          lastCounsel: logs.at(-1)?.date ?? "",
        };
      }),
    );
    return { classroom, rows };
  }, [classroomId]);
  const [sort, setSort] = useState<SortState>({ key: "number", desc: false });
  const [fComp, setFComp] = useState<Competency | "">("");
  const [fLevel, setFLevel] = useState<Level | "">(4);
  const [fStatus, setFStatus] = useState<StudentStatus | "">("");

  if (!data) return null;
  const { classroom, rows = [] } = data;
  if (!classroom) return <NotFoundPage message="학급을 찾을 수 없습니다." />;

  const filtered = rows.filter(
    (r) =>
      (!fComp || !fLevel || r.levels[fComp] === fLevel) &&
      (!fStatus || r.status === fStatus),
  );
  const value = (r: Row): string | number => {
    if (sort.key === "number") return r.number;
    if (sort.key === "name") return r.name;
    if (sort.key === "status") return STATUS_ORDER.indexOf(r.status);
    if (sort.key === "lastCounsel") return r.lastCounsel || "0";
    return r.levels[sort.key] ?? 9; // 진단 없음은 맨 뒤
  };
  const sorted = [...filtered].sort((a, b) => {
    const [x, y] = [value(a), value(b)];
    const c =
      typeof x === "number" && typeof y === "number"
        ? x - y
        : String(x).localeCompare(String(y), "ko");
    return sort.desc ? -c : c || a.number - b.number;
  });
  const cls = classroom;
  const title = `${cls.grade}학년 ${cls.classNo}반`;
  const thProps = {
    sort,
    onSort: (k: SortKey) =>
      setSort((s) => ({ key: k, desc: s.key === k ? !s.desc : false })),
  };
  const filterNote = [
    fComp && fLevel
      ? `${COMPETENCY_LABELS[fComp]} ‘${LEVEL_LABELS[fLevel]}’`
      : "",
    fStatus ? STATUS_LABELS[fStatus] : "",
  ]
    .filter(Boolean)
    .join(", ");

  function exportCsv() {
    const csv = Papa.unparse({
      fields: [
        "번호",
        "이름",
        "희망 진로",
        ...COMPS.map((c) => COMPETENCY_LABELS[c]),
        "진로 일관성",
        "상태",
        "최근 상담일",
      ],
      data: sorted.map((r) => [
        r.number,
        r.name,
        r.career,
        ...COMPS.map((c) => (r.levels[c] ? LEVEL_LABELS[r.levels[c]] : "")),
        r.consistency,
        STATUS_LABELS[r.status],
        r.lastCounsel,
      ]),
    });
    // 엑셀에서 한글이 깨지지 않도록 BOM을 붙임
    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8" }),
    );
    const a = Object.assign(document.createElement("a"), {
      href: url,
      download: `반현황표_${cls.grade}학년${cls.classNo}반_${todayStr()}.csv`,
    });
    a.click();
    URL.revokeObjectURL(url);
  }

  return (
    <div className="min-h-screen bg-paper py-6 print:bg-white print:py-0">
      <style>{"@page { size: A4 landscape; margin: 12mm; }"}</style>
      {/* 화면 전용 도구줄 */}
      <div className="mx-auto mb-4 flex max-w-[277mm] flex-wrap items-end justify-between gap-3 px-2 print:hidden">
        <Link
          to={`/class/${classroom.id}`}
          className="text-navy-500 hover:text-navy-700 hover:underline"
        >
          ‹ {title} 화면으로
        </Link>
        <div className="flex flex-wrap items-center gap-2 text-sm text-navy-700">
          <span>필터</span>
          <Select
            value={fComp}
            onChange={(e) => setFComp(e.target.value as Competency | "")}
            aria-label="역량" className="!w-auto"
          >
            <option value="">역량 전체</option>
            {COMPS.map((c) => (
              <option key={c} value={c}>
                {COMPETENCY_LABELS[c]}
              </option>
            ))}
          </Select>
          <Select
            value={fLevel}
            onChange={(e) =>
              setFLevel(e.target.value ? (Number(e.target.value) as Level) : "")
            }
            aria-label="수준" className="!w-auto"
            disabled={!fComp}
          >
            <option value="">수준 전체</option>
            {([1, 2, 3, 4] as Level[]).map((l) => (
              <option key={l} value={l}>
                {LEVEL_LABELS[l]}
              </option>
            ))}
          </Select>
          <Select
            value={fStatus}
            onChange={(e) => setFStatus(e.target.value as StudentStatus | "")}
            aria-label="상태" className="!w-auto"
          >
            <option value="">상태 전체</option>
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </Select>
          <Button
            variant="secondary"
            onClick={exportCsv}
            disabled={!sorted.length}
          >
            CSV 내보내기
          </Button>
          <Button onClick={() => window.print()}>인쇄 (A4 가로)</Button>
        </div>
      </div>

      <article className="mx-auto max-w-[277mm] bg-white p-6 text-[10pt] shadow-sm print:max-w-none print:p-0 print:shadow-none">
        <h1 className="font-serif text-xl font-bold text-navy-900">
          {classroom.year}학년도 {title} 학생 현황표
        </h1>
        <p className="mt-1 text-stone-500">
          {todayStr().replaceAll("-", ". ")}. 기준 · {sorted.length}명
          {filterNote && ` (필터: ${filterNote})`} · 역량 수준은 항목 평균, 최근
          AI 진단 기준
        </p>
        {sorted.length === 0 ? (
          <p className="mt-6 text-center text-stone-500">
            조건에 맞는 학생이 없습니다.
          </p>
        ) : (
          <div className="mt-3 overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[880px] border-collapse print:min-w-0">
              <thead>
                <tr>
                  <Th {...thProps} k="number" className="w-12">
                    번호
                  </Th>
                  <Th {...thProps} k="name" className="w-20">
                    이름
                  </Th>
                  <th className="w-24 border border-stone-300 bg-navy-50 px-2 py-1.5 text-left font-semibold text-navy-900">
                    희망 진로
                  </th>
                  {COMPS.map((c) => (
                    <Th key={c} {...thProps} k={c} className="w-20">
                      {COMPETENCY_LABELS[c]}
                    </Th>
                  ))}
                  <th className="border border-stone-300 bg-navy-50 px-2 py-1.5 text-left font-semibold text-navy-900">
                    진로 일관성
                  </th>
                  <Th {...thProps} k="status" className="w-20">
                    상태
                  </Th>
                  <Th {...thProps} k="lastCounsel" className="w-24">
                    최근 상담일
                  </Th>
                </tr>
              </thead>
              <tbody>
                {sorted.map((r) => (
                  <tr key={r.id} className="break-inside-avoid align-top">
                    <td className="border border-stone-300 px-2 py-1.5 text-center">
                      {r.number}
                    </td>
                    <td className="border border-stone-300 px-2 py-1.5">
                      <Link
                        to={`/student/${r.id}`}
                        className="font-medium text-navy-900 hover:underline print:no-underline"
                      >
                        {r.name}
                      </Link>
                    </td>
                    <td className="border border-stone-300 px-2 py-1.5">
                      {r.career || "—"}
                    </td>
                    {COMPS.map((c) => {
                      const l = r.levels[c];
                      return (
                        <td
                          key={c}
                          className={`border border-stone-300 px-2 py-1.5 ${l ? LEVEL_COLOR[l] : "text-stone-400"}`}
                        >
                          {l ? LEVEL_LABELS[l] : "—"}
                        </td>
                      );
                    })}
                    <td className="border border-stone-300 px-2 py-1.5 text-[9pt] leading-snug">
                      {r.consistency || "—"}
                    </td>
                    <td className="border border-stone-300 px-2 py-1.5">
                      {STATUS_LABELS[r.status]}
                    </td>
                    <td className="border border-stone-300 px-2 py-1.5">
                      {r.lastCounsel
                        ? r.lastCounsel.replaceAll("-", ". ") + "."
                        : "—"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </article>
    </div>
  );
}
