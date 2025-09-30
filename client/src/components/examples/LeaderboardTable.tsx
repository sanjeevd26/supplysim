import LeaderboardTable from '../LeaderboardTable';

export default function LeaderboardTableExample() {
  const mockData = [
    { rank: 1, teamName: 'Supply Chain Wizards', score: 9850, revenue: 8.9, serviceLevel: 96.5, change: 2 },
    { rank: 2, teamName: 'Logistics Masters', score: 9720, revenue: 8.5, serviceLevel: 95.2, change: -1 },
    { rank: 3, teamName: 'Distribution Kings', score: 9580, revenue: 8.2, serviceLevel: 94.8, change: 1 },
    { rank: 4, teamName: 'Inventory Pros', score: 9340, revenue: 7.9, serviceLevel: 93.5, change: 0 },
    { rank: 5, teamName: 'Market Leaders', score: 9120, revenue: 7.6, serviceLevel: 92.8, change: -2 },
  ];

  return (
    <div className="p-8">
      <LeaderboardTable entries={mockData} />
    </div>
  );
}
