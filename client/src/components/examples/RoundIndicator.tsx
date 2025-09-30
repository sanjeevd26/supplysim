import RoundIndicator from '../RoundIndicator';

export default function RoundIndicatorExample() {
  return (
    <div className="p-8">
      <RoundIndicator currentRound={3} totalRounds={12} timeRemaining="5:30" />
    </div>
  );
}
