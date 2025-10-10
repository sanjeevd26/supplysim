import * as XLSX from 'xlsx';
import { storage } from './storage';

export async function exportGameResultsToCSV(gameId: string, round: number): Promise<string> {
  const results = await storage.getRoundResultsByGameAndRound(gameId, round);
  const teams = await storage.getTeamsByGame(gameId);
  
  // Create team lookup map
  const teamMap = new Map(teams.map(t => [t.id, t]));
  
  // Define CSV headers
  const headers = [
    'Team Name',
    'Revenue',
    'COGS',
    'Production Cost',
    'Fixed Cost',
    'Gross Profit',
    'Gross Margin (%)',
    'Inventory Cost',
    'Distribution Cost',
    'Total Costs',
    'Service Level (%)',
    'Forecast Accuracy (%)',
    'Days On Hand',
    'Market Share (%)',
    'Capacity Utilization (%)',
    'Projected Service Level (%)',
    'Truck Utilization (%)',
    'Spot Reliance (%)',
    'Composite Score',
    'Z-Score'
  ];
  
  // Build CSV rows
  const rows = results.map(result => {
    const team = teamMap.get(result.teamId);
    const totalCosts = result.cogs + result.inventoryCost + result.distributionCost;
    
    return [
      team?.teamName || 'Unknown',
      result.revenue.toFixed(2),
      result.cogs.toFixed(2),
      (result.productionCost || 0).toFixed(2),
      (result.fixedCost || 0).toFixed(2),
      result.grossProfit.toFixed(2),
      result.grossMargin.toFixed(2),
      result.inventoryCost.toFixed(2),
      result.distributionCost.toFixed(2),
      totalCosts.toFixed(2),
      result.serviceLevel.toFixed(2),
      result.forecastAccuracy.toFixed(2),
      result.daysOnHand.toFixed(2),
      result.marketShare.toFixed(2),
      result.capacityUtilization.toFixed(2),
      result.projectedServiceLevel.toFixed(2),
      result.truckUtilization.toFixed(2),
      result.spotReliance.toFixed(2),
      result.score.toString(),
      result.zScore.toFixed(4)
    ];
  });
  
  // Combine headers and rows into CSV string
  const csvContent = [
    headers.join(','),
    ...rows.map(row => row.join(','))
  ].join('\n');
  
  return csvContent;
}

export async function exportGameResultsToExcel(gameId: string, round: number): Promise<Buffer> {
  const results = await storage.getRoundResultsByGameAndRound(gameId, round);
  const teams = await storage.getTeamsByGame(gameId);
  
  // Create team lookup map
  const teamMap = new Map(teams.map(t => [t.id, t]));
  
  // Prepare data for Excel
  const excelData = results.map(result => {
    const team = teamMap.get(result.teamId);
    const totalCosts = result.cogs + result.inventoryCost + result.distributionCost;
    
    return {
      'Team Name': team?.teamName || 'Unknown',
      'Revenue': result.revenue,
      'COGS': result.cogs,
      'Production Cost': result.productionCost || 0,
      'Fixed Cost': result.fixedCost || 0,
      'Gross Profit': result.grossProfit,
      'Gross Margin (%)': result.grossMargin,
      'Inventory Cost': result.inventoryCost,
      'Distribution Cost': result.distributionCost,
      'Total Costs': totalCosts,
      'Service Level (%)': result.serviceLevel,
      'Forecast Accuracy (%)': result.forecastAccuracy,
      'Days On Hand': result.daysOnHand,
      'Market Share (%)': result.marketShare,
      'Capacity Utilization (%)': result.capacityUtilization,
      'Projected Service Level (%)': result.projectedServiceLevel,
      'Truck Utilization (%)': result.truckUtilization,
      'Spot Reliance (%)': result.spotReliance,
      'Composite Score': result.score,
      'Z-Score': result.zScore
    };
  });
  
  // Create workbook and worksheet
  const wb = XLSX.utils.book_new();
  const ws = XLSX.utils.json_to_sheet(excelData);
  
  // Set column widths for better readability
  const colWidths = [
    { wch: 20 }, // Team Name
    { wch: 15 }, // Revenue
    { wch: 15 }, // COGS
    { wch: 18 }, // Production Cost
    { wch: 15 }, // Fixed Cost
    { wch: 15 }, // Gross Profit
    { wch: 18 }, // Gross Margin (%)
    { wch: 18 }, // Inventory Cost
    { wch: 18 }, // Distribution Cost
    { wch: 15 }, // Total Costs
    { wch: 18 }, // Service Level (%)
    { wch: 20 }, // Forecast Accuracy (%)
    { wch: 15 }, // Days On Hand
    { wch: 18 }, // Market Share (%)
    { wch: 22 }, // Capacity Utilization (%)
    { wch: 25 }, // Projected Service Level (%)
    { wch: 20 }, // Truck Utilization (%)
    { wch: 18 }, // Spot Reliance (%)
    { wch: 18 }, // Composite Score
    { wch: 12 }  // Z-Score
  ];
  ws['!cols'] = colWidths;
  
  // Add worksheet to workbook
  XLSX.utils.book_append_sheet(wb, ws, `Round ${round} Results`);
  
  // Generate buffer
  const excelBuffer = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  
  return excelBuffer;
}
