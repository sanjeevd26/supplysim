import GameLobbyCard from '../GameLobbyCard';

export default function GameLobbyCardExample() {
  return (
    <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 p-8">
      <GameLobbyCard 
        gameName="Supply Chain Masters"
        players={6}
        maxPlayers={8}
        status="waiting"
        onJoin={() => console.log('Joined game')}
      />
      <GameLobbyCard 
        gameName="Regional Competition"
        players={8}
        maxPlayers={8}
        status="in-progress"
        round={3}
      />
      <GameLobbyCard 
        gameName="Practice Round"
        players={4}
        maxPlayers={8}
        status="completed"
      />
    </div>
  );
}
