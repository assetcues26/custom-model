import { getGradeColors } from '../utils/resultSchema';

export default function GradeBadge({ grade }) {
  if (grade == null || grade === '') return null;
  const colors = getGradeColors(grade);

  return (
    <span
      className="grade-badge"
      style={{
        backgroundColor: colors.bg,
        color: colors.text,
        borderColor: colors.accent,
      }}
    >
      {String(grade)}
    </span>
  );
}
