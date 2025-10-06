import { advanceRoundTDPbyTDP } from '../server/roundProgressionTDP';

const gameId = 'eb74baa7-4b46-46ec-95ac-d652e792be9a';

console.log('Re-processing Round 1 for game:', gameId);

advanceRoundTDPbyTDP(gameId)
  .then(() => {
    console.log('✅ Round 1 re-processed successfully with detailed results!');
    process.exit(0);
  })
  .catch((error) => {
    console.error('❌ Error processing round:', error);
    process.exit(1);
  });
