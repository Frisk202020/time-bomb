import shared, { BaseParams, event_parser } from "@/shared";
import { Dispatch, SetStateAction, useState } from "react";
import { JSX } from "react/jsx-runtime";
import z from "zod";

type State = [string, Dispatch<SetStateAction<string>>]

interface CardState {
    sprite: State,
    className: State
}

export default function Game({ base, gameInfo } : { base: BaseParams, gameInfo: z.infer<typeof event_parser.gameInfo> }) {
    const scissors = (msg: MessageEvent) => {
        const data = shared.parse("scissors", msg);
        if (data === null) return false;

        base.socket.send(shared.create_message("changeHand", {
            player: opponentNames[0]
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

    const selectHand = (msg: MessageEvent) => {
        const data = shared.parse("selectCard", msg);
        if (data === null) return false;

        setSelectedCard(data.card);
        return true;
    }

    base.socket.onmessage = (msg) => {
        if (scissors(msg)) return;
        if (changeHand(msg)) return;
        if (selectHand(msg)) return;

        const data = shared.parse("cutCardResult", msg);
        if (data === null) return;

        setDisabled(true);

        const state = player_cards.get(data.player)!.get(data.card)!;
        state.className[1]("flip");

        new Promise((r) => setTimeout(r, 1500)).then(() => state.sprite[1](data.result));
        new Promise((r) => setTimeout(r, 3000)).then(() => state.className[1]("flipped"));
    }

    const [disabled, setDisabled] = useState(true);
    const [ready, setReady] = useState(false);
    const [selectedCard, setSelectedCard] = useState<string|null>(null);

    const player_cards = new Map<string, Map<string, CardState>>();
    const players = new Map<string, JSX.Element>();
    gameInfo.players.forEach((p) => {
        const states = new Map<string, CardState>();

        players.set(p.pseudo, <div className="center">
            <p>Main de {p.pseudo}</p>
            <div style={{display: "flex", flexWrap: "wrap"}}>
                {p.cards.map((x, i) => {
                    const state = {
                        sprite: useState("Blank"),
                        className: useState("")
                    };

                    states.set(x, state);
                    return <div 
                        className={`card ${state.className[0] === '' && selectedCard === x ? 'card-selected' : state.className[0]}`} 
                        key={`${p.pseudo}.card.${i}`} 
                        onDoubleClick={() => {
                            if (!disabled && selectedCard === x) 
                                base.socket.send(shared.create_message("cutCard", {player: p.pseudo, card: x}))
                        }}
                        onClick={() => {
                            if (!disabled) base.socket.send(shared.create_message("selectCard", {card: x}));
                        }
                    }>
                        <img src={`/${state.sprite[0]}.png`}></img>
                    </div>
                })}
            </div>
        </div>);

        player_cards.set(p.pseudo, states);
    });

    const ownHand = <div className="center">
        <p>Main personnelle</p>
        <div style={{width: "80vw", display: "flex", flexWrap: "wrap"}}>
            {gameInfo.cards.map((x, i) => <div
                className={`card ${player_cards.get(base.pseudo)!.get(x.id)!.className[0] === 'flipped' ? 'flipped' : ''}`}
                key={`card.${i}`}
            >
                <img src={`/${x.value}.png`}></img>
            </div>)}
        </div>
    </div>

    const opponentNames = players.keys().filter((k) => k !== base.pseudo).toArray();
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
                    {p}
                </button>)}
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