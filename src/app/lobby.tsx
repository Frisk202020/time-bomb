import shared, { BaseParams } from "@/shared";
import { useState } from "react";
import Game from "./game";

export default function Lobby({ base, players, master } : { base: BaseParams, players: number, master: string }) {
    const [isMaster, setIsMaster] = useState(base.pseudo === master);
    const [nPlayers, setNPlayers] = useState(players);

    const parse_lobby = (msg: MessageEvent) => {
        const data = shared.parse("lobby", msg);
        if (data === null) return false;

        setNPlayers(data.players);
        setIsMaster(data.master === base.pseudo);

        return true;
    }

    base.socket.onmessage = (msg) => {
        if (parse_lobby(msg)) return;
        
        const data = shared.parse("gameInfo", msg);
        if (data === null) return;

        base.display(<Game base={base} gameInfo={data}></Game>)
    };
    
    return <>
        <p>En attente de nouveaux joueurs...</p>
        <p>Joueurs connectés : {nPlayers}</p>
        <p>Chef de session : {isMaster ? "Vous" : master}</p>
        {isMaster ? <button onClick={() => {
            base.socket.send(shared.create_message("start", {}));
        }}>Commencer la partie</button> : <></>}
    </>
}