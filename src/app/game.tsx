import shared, { BaseParams, event_parser } from "@/shared";
import { useState } from "react";
import { JSX } from "react/jsx-runtime";
import z from "zod";

export default function Game({ base, gameInfo } : { base: BaseParams, gameInfo: z.infer<typeof event_parser.gameInfo> }) {
    const scissors = (msg: MessageEvent) => {
        const data = shared.parse("scissors", msg);
        if (data === null) return false;

        base.socket.send(shared.create_message("changeHand", {
            player: opponentNames.toArray()[0]
        }));

        setDisabled(false);
        return true;
    }

    const changeHand = (msg: MessageEvent) => {
        const data = shared.parse("changeHand", msg);
        if (data === null) return false;

        setSelectedPlayer(data.player);
        setGlobal(true);
        return true;
    }

    base.socket.onmessage = (msg) => {
        if (scissors(msg)) return;
        if (changeHand(msg)) return;

        const data = shared.parse("selectCard", msg);
        if (data === null) return;

        setSelectedCard(data.card);
    }

    const [disabled, setDisabled] = useState(true);
    const [ready, setReady] = useState(false);

    const [selectedCard, setSelectedCard] = useState<string|null>(null);

    const ownHand = <div className="center" style={{width: "20vw"}}>
        {gameInfo.cards.map((x, i) => <p key={`card.${i}`}>{x}</p>)}
    </div>

    const players = new Map<string, JSX.Element>();
    gameInfo.players.forEach((p) => players.set(p.pseudo, <div style={{display: "flex", flexWrap: "wrap"}}>
        {p.cards.map((x, i) => <div className={`card${selectedCard === x ? '-selected' : ''}`} key={`${p.pseudo}.card.${i}`} onClick={() => {
            if (!disabled) base.socket.send(shared.create_message("selectCard", {card: x}));
        }}></div>)}
    </div>));

    const opponentNames = players.keys().filter((k) => k !== base.pseudo);

    const [selectedPlayer, setSelectedPlayer] = useState("");
    const [global, setGlobal] = useState(false);

    return <>
        <div className="center-row">
            <div className="center" style={{
                width: "20vw",
                height: "90vh"
            }}>
                {opponentNames.map((p, i) => <button 
                    disabled={disabled} 
                    key={`player.${i}`} 
                    onClick={() => base.socket.send(shared.create_message("changeHand", { player: p }))}
                >
                    {p === base.pseudo ? "Vous" : p}
                </button>).toArray()}
            </div>

            <div style={{
                width: "80vw",
                height: "90vh"
            }}>
                {global ? players.get(selectedPlayer)! : ownHand}
            </div>
        </div>

        {ready ? <div>
            <button onClick={() => setGlobal(false)}>Main personnelle</button>
            <button onClick={() => setGlobal(true)} disabled={selectedPlayer === ""}>Vue globale</button>
        </div> : <button onClick={() => {
            base.socket.send(shared.create_message("ready", {}));
            setReady(true);
        }}>Prêt</button>}
    </>;
}