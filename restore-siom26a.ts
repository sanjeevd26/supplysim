import { neon } from "@neondatabase/serverless";
import * as fs from "fs";

const sql = neon(process.env.DATABASE_URL!);
const gameId = 'e75f49cc-968d-4d5e-bede-202a6ec5c6c8';

async function main() {
  console.log('Creating SIOM24-26-A game...');
  
  // Create game
  await sql`INSERT INTO games (id, name, admin_email, total_rounds, current_round, round_duration_minutes, status, configuration_status, round_status, created_at)
    VALUES (${gameId}, 'SIOM24-26-A', 'd.sanjeev@gmail.com', 12, 1, 1440, 'in-progress', 'finalized', 'briefing', NOW())`;
  
  // Create regions
  const regions: any = {};
  regions['Valletania'] = await sql`INSERT INTO regions (id, game_id, name, capital, area, population, gdp, per_capita_income, unemployment_rate, market_type)
    VALUES (gen_random_uuid(), ${gameId}, 'Valletania', 'Valletania City', 750000, 45000000, 1200, 26667, 4.5, 'developed') RETURNING id`;
  regions['Devasthana'] = await sql`INSERT INTO regions (id, game_id, name, capital, area, population, gdp, per_capita_income, unemployment_rate, market_type)
    VALUES (gen_random_uuid(), ${gameId}, 'Devasthana', 'Devasthana City', 920000, 85000000, 850, 10000, 7.5, 'emerging') RETURNING id`;
  
  // Create categories
  const categories: any = {};
  categories['Personal Care'] = await sql`INSERT INTO categories (id, game_id, name) VALUES (gen_random_uuid(), ${gameId}, 'Personal Care') RETURNING id`;
  categories['Nutrition'] = await sql`INSERT INTO categories (id, game_id, name) VALUES (gen_random_uuid(), ${gameId}, 'Nutrition') RETURNING id`;
  
  // Create products
  const productData = [
    ['GlowShine', 'Personal Care', 45, 20, 30],
    ['SmoothDew', 'Personal Care', 52, 24, 30],
    ['DermaShield', 'Personal Care', 38, 18, 30],
    ['EnergOn', 'Nutrition', 28, 12, 40],
    ['MegaEdge', 'Nutrition', 35, 15, 40],
    ['VitaBoost', 'Nutrition', 42, 18, 40]
  ];
  
  const products: any = {};
  for (const [name, cat, price, cost, pallet] of productData) {
    const catId = categories[cat as string][0].id;
    const result = await sql`INSERT INTO products (id, game_id, category_id, name, base_price, unit_cost, pallet_size)
      VALUES (gen_random_uuid(), ${gameId}, ${catId}, ${name}, ${price}, ${cost}, ${pallet}) RETURNING id, name`;
    products[name as string] = result[0];
  }
  
  // Create locations (depots)
  const depotData = [
    ['Carlsenton', 'Valletania', 15],
    ['Marenfurt', 'Valletania', 15],
    ['Nordenmark', 'Valletania', 15],
    ['Ramapatna', 'Devasthana', 12],
    ['Chandavati', 'Devasthana', 12],
    ['Udayagram', 'Devasthana', 12]
  ];
  
  const depots: any = {};
  for (const [name, region, cost] of depotData) {
    const regionId = regions[region as string][0].id;
    const result = await sql`INSERT INTO locations (id, game_id, region_id, name, type, storage_cost_per_pallet_per_tdp, products_category, network_index)
      VALUES (gen_random_uuid(), ${gameId}, ${regionId}, ${name}, 'depot', ${cost}, NULL, 0) RETURNING id, name`;
    depots[name as string] = result[0];
  }
  
  // Create teams
  const teamNames = ['T-Power', 'Ops-Timizers & Co', 'KaizenX', '9-Sigma', 'ResiliTech', 'Ctrl+Alt+Delete Pvt Ltd', 'Just In Team', 'OPSPIRE'];
  for (const teamName of teamNames) {
    await sql`INSERT INTO teams (id, game_id, team_name, score, revenue, service_level, inventory_cost, gross_margin, forecast_accuracy, days_on_hand, market_share, capacity_utilization, cost_to_serve, price_realization, spot_reliance, cumulative_score)
      VALUES (gen_random_uuid(), ${gameId}, ${teamName}, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0)`;
  }
  
  console.log('Game structure created. Importing sales history from CSV...');
  
  // Read and parse CSV
  const csvContent = fs.readFileSync('attached_assets/sales_history_2025-10-06_1759857640287.csv', 'utf-8');
  const lines = csvContent.split('\n').slice(1); // Skip header
  
  let count = 0;
  const batch: any[] = [];
  
  for (const line of lines) {
    if (!line.trim()) continue;
    const [tdpCont, year, month, tdp, productName, category, depotName, region, units] = line.split(',');
    
    const productId = products[productName]?.id;
    const depotId = depots[depotName]?.id;
    
    if (!productId || !depotId) {
      console.log(`Skipping line - missing mapping: ${productName}, ${depotName}`);
      continue;
    }
    
    const price = productData.find((p: any) => p[0] === productName)?.[2] || 0;
    const revenue = parseInt(units) * (price as number);
    
    batch.push({
      productId,
      depotId,
      year: parseInt(year),
      month: parseInt(month),
      tdp: parseInt(tdp),
      units: parseInt(units),
      revenue
    });
    
    if (batch.length >= 500) {
      for (const row of batch) {
        await sql`INSERT INTO sales_history (id, game_id, product_id, depot_id, year, month, tdp, units, revenue)
          VALUES (gen_random_uuid(), ${gameId}, ${row.productId}, ${row.depotId}, ${row.year}, ${row.month}, ${row.tdp}, ${row.units}, ${row.revenue})`;
      }
      count += batch.length;
      console.log(`Imported ${count} records...`);
      batch.length = 0;
    }
  }
  
  // Insert remaining
  for (const row of batch) {
    await sql`INSERT INTO sales_history (id, game_id, product_id, depot_id, year, month, tdp, units, revenue)
      VALUES (gen_random_uuid(), ${gameId}, ${row.productId}, ${row.depotId}, ${row.year}, ${row.month}, ${row.tdp}, ${row.units}, ${row.revenue})`;
  }
  count += batch.length;
  
  console.log(`\n✅ Complete! Imported ${count} sales history records`);
  
  // Verify
  const verifyResult = await sql`
    SELECT r.name as region, l.name as depot, c.name as category, p.name as product, COUNT(*) as count
    FROM sales_history sh
    JOIN products p ON sh.product_id = p.id
    JOIN locations l ON sh.depot_id = l.id
    JOIN categories c ON p.category_id = c.id
    JOIN regions r ON l.region_id = r.id
    WHERE sh.game_id = ${gameId}
    GROUP BY r.name, l.name, c.name, p.name
    ORDER BY r.name, l.name, p.name
    LIMIT 10`;
  
  console.log('\nSample data with proper joins:');
  console.table(verifyResult);
}

main().catch(console.error);
