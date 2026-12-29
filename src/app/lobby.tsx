import shared from "@/shared";
import { useState } from "react";

export default function Lobby({ pseudo, socket, players, master } : { pseudo: string, socket: WebSocket, players: number, master: string }) {
    const [isMaster, setIsMaster] = useState(pseudo === master);
    const [nPlayers, setNPlayers] = useState(players);

    socket.onmessage = (msg) => shared.silent_fail(() => {
        const { players, master } = shared.parse("lobby", msg);
        console.log(`received ${players} ${pseudo}`);
        setNPlayers(players);
        setIsMaster(master === pseudo);
    });
    
    return <>
        <p>En attente de nouveaux joueurs...</p>
        <p>Joueurs connectés : {nPlayers}</p>
        <p>Chef de session : {isMaster ? "Vous" : master}</p>
        {isMaster ? <button>Commencer la partie</button> : <></>}
    </>
}