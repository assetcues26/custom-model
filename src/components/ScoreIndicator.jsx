import { getGradeColors, formatConditionScore, normalizeConditionScore } from '../utils/resultSchema';

export default function ScoreIndicator({ score, grade }) {
  const numericScore = normalizeConditionScore(score);
  const isValid = numericScore != null;
  const normalized = isValid ? numericScore : 0;
  const percentage = (normalized / 10) * 100;
  const colors = getGradeColors(grade);
  const label = formatConditionScore(numericScore);

  return (
    <div className="score-indicator">
      <div className="score-indicator__header">
        <span className="score-indicator__label">Condition Score</span>
        {isValid && (
          <span className="score-indicator__value" style={{ color: colors.text }}>
            {label}
            <span className="score-indicator__max">/10</span>
          </span>
        )}
      </div>
      <div className="score-indicator__track">
        <div
          className="score-indicator__fill"
          style={{ width: `${percentage}%`, backgroundColor: colors.bar }}
        />
      </div>
    </div>
  );
}
