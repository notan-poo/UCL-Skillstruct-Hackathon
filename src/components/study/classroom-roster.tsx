import { Users } from "lucide-react";
import { personalities, knowledgeLevels } from "@/lib/study/student-settings";
import {
  classroomStudentSchema,
  defaultRoster,
  type ClassroomStudent,
} from "@/lib/study/classroom";
export function ClassroomRoster({
  students,
  onChange,
}: {
  students: ClassroomStudent[];
  onChange?: (students: ClassroomStudent[]) => void;
}) {
  function change(index: number, key: "personality" | "priorKnowledge", value: string) {
    onChange?.(
      students.map((s, i) =>
        i === index ? classroomStudentSchema.parse({ ...s, [key]: value }) : s,
      ),
    );
  }
  return (
    <section className="classroom-roster" aria-label="Simulated classroom students">
      <h2 className="flex items-center gap-2 font-semibold text-sm mb-4">
        <Users size={18} />
        Your simulated class
      </h2>
      {onChange && (
        <div className="mb-4">
          <label htmlFor="class-size" className="field-label">
            Class size
          </label>
          <select
            id="class-size"
            className="field-input"
            value={students.length}
            onChange={(e) =>
              onChange(
                defaultRoster.slice(0, Number(e.target.value)).map((s, i) => students[i] ?? s),
              )
            }
          >
            {[2, 3, 4, 5].map((n) => (
              <option key={n} value={n}>
                {n} students
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="space-y-4">
        {students.map((s, i) => (
          <div key={s.id} className="classroom-pupil">
            <div className="flex items-center gap-3 mb-2">
              <span className="pupil-initial" aria-hidden="true">
                {s.name[0]}
              </span>
              <strong>{s.name}</strong>
            </div>
            {onChange ? (
              <div className="field-row">
                <div>
                  <label className="field-label" htmlFor={`${s.id}-personality`}>
                    {s.name}’s personality
                  </label>
                  <select
                    id={`${s.id}-personality`}
                    className="field-input"
                    value={s.personality}
                    onChange={(e) => change(i, "personality", e.target.value)}
                  >
                    {Object.entries(personalities).map(([v, p]) => (
                      <option key={v} value={v}>
                        {p.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="field-label" htmlFor={`${s.id}-knowledge`}>
                    {s.name}’s prior knowledge
                  </label>
                  <select
                    id={`${s.id}-knowledge`}
                    className="field-input"
                    value={s.priorKnowledge}
                    onChange={(e) => change(i, "priorKnowledge", e.target.value)}
                  >
                    {Object.entries(knowledgeLevels).map(([v, k]) => (
                      <option key={v} value={v}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <p className="text-xs text-muted-foreground">
                {personalities[s.personality].label} · {knowledgeLevels[s.priorKnowledge].label}
              </p>
            )}
          </div>
        ))}
      </div>
    </section>
  );
}
