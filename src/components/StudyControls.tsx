"use client";

import { StudyGrade } from "@/types";

// TODO: StudyControls component
// - Renders SM-2 quality grade buttons (Again / Hard / Good / Easy)
// - Calls onGrade callback with the selected grade (0–5)

interface StudyControlsProps {
  onGrade: (grade: StudyGrade) => void;
  disabled?: boolean;
}

const GRADE_LABELS: { grade: StudyGrade; label: string }[] = [
  { grade: 0, label: "Again" },
  { grade: 2, label: "Hard" },
  { grade: 3, label: "Good" },
  { grade: 5, label: "Easy" },
];

export default function StudyControls({ onGrade, disabled }: StudyControlsProps) {
  return (
    <div>
      {GRADE_LABELS.map(({ grade, label }) => (
        <button
          key={grade}
          onClick={() => onGrade(grade)}
          disabled={disabled}
        >
          {label}
        </button>
      ))}
    </div>
  );
}
