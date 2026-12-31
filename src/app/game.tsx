import shared, { BaseParams, Card, GameInfo } from "@/shared";
import { useRef, useState } from "react";
import { JSX } from "react/jsx-runtime";
import Results from "./results";

interface CardState {
    sprite: Card,
    className: string
}

function buildDisplayMap(info: GameInfo) {
    const initialCardStates = new Map<string, Map<string, CardState>>()

    for (const p of info.players) {
        const map = new Map<string, CardState>();

        for (const x of p.cards) {
            map.set(x, {
                sprite: "Blank",
                className: ""
            })
        }

        initialCardStates.set(p.pseudo, map);
    }

    return initialCardStates;
}

export default function Game({ base, gameInfo } : { base: BaseParams, gameInfo: GameInfo }) {
    const roundIdRef = useRef(0);
    const foundBomb = useRef(false);
    const cables = useRef(0);
    const [cablesDisplay, setCablesDisplay] = useState(0);

    const is_ended = () => foundBomb.current || cables.current === players.size;
    
    const try_end_game = () => {
        if (!is_ended()) return false;

        setDisabled(true);
        base.socket.close();

        return true;
    }

    const end_game = (traitorsWon: boolean|null) => new Promise((r) => setTimeout(r, 2000)).then(
        () => base.display(<Results traitorsWon={traitorsWon} pseudo={base.pseudo} display={base.display}></Results>)
    );

    const try_display_results = () => {
        if (is_ended()) end_game(foundBomb.current)
    }

    base.socket.onclose = () => {
        if (!is_ended()) end_game(null);
    }

    const [currentGameInfo, setCurrentGameInfo] = useState(gameInfo);
    const [cardDisplayStates, _setCardDisplayStates] = useState(buildDisplayMap(gameInfo));
    const setCardDisplayStates = (roundId: number, pseudo: string, card: string, value: { sprite?: Card, className?: string }) => {
        if (roundId !== roundIdRef.current) return;

        _setCardDisplayStates((prev) => {
            const next = new Map(prev);

            const x = next.get(pseudo)!.get(card)!;
            x.className = value.className ?? x.className;
            x.sprite = value.sprite ?? x.sprite;

            return next;
        })
    }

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

    const cutCardResult = (msg: MessageEvent) => {
        const data = shared.parse("cutCardResult", msg);
        if (data === null) return false;

        switch(data.result) {
            case "Bomb": foundBomb.current = true; break;
            case "Cable": cables.current++; break;
        }

        const roundId = roundIdRef.current;
        setDisabled(true);
        setCardDisplayStates(roundId, data.player, data.card, { className: "flip" });

        new Promise((r) => setTimeout(r, 1500)).then(() => setCardDisplayStates(roundId, data.player, data.card, { sprite: data.result }));
        new Promise((r) => setTimeout(r, 3000)).then(() => {
            setCardDisplayStates(roundId, data.player, data.card, { className: "flipped" });
            setCablesDisplay(cables.current);
            try_display_results();
        });

        return true;
    }

    base.socket.onmessage = (msg) => {
        if (try_end_game()) return;

        if (scissors(msg)) return;
        if (changeHand(msg)) return;
        if (selectHand(msg)) return;
        if (cutCardResult(msg)) return;
        
        const data = shared.parse("nextRound", msg);
        if (data === null) return;

        const newInfo: GameInfo = {
            traitor: gameInfo.traitor,
            players: data.players,
            cards: data.cards
        }

        roundIdRef.current += 1;
        setCurrentGameInfo(newInfo);
        _setCardDisplayStates(buildDisplayMap(newInfo));
        if (data.scissors === base.pseudo) {
            setDisabled(false);
            base.socket.send(shared.create_message("changeHand", { player: opponentNames[0] }))
        }
    }

    const [disabled, setDisabled] = useState(true);
    const [ready, setReady] = useState(false);
    const [selectedCard, setSelectedCard] = useState<string|null>(null);

    const players = new Map<string, JSX.Element>();
    currentGameInfo.players.forEach((p) => {
        players.set(p.pseudo, <div className="center">
            <p>Main de {p.pseudo}</p>
            <div style={{display: "flex", flexWrap: "wrap"}}>
                {p.cards.map((x, i) => {
                    const state = cardDisplayStates.get(p.pseudo)!.get(x)!;

                    return <div 
                        className={`card ${state.className === '' && selectedCard === x ? 'card-selected' : state.className}`} 
                        key={`${p.pseudo}.card.${i}`} 
                        onDoubleClick={() => {
                            if (!disabled && selectedCard === x) 
                                base.socket.send(shared.create_message("cutCard", {player: p.pseudo, card: x}))
                        }}
                        onClick={() => {
                            if (!disabled) base.socket.send(shared.create_message("selectCard", {card: x}));
                        }
                    }>
                        <img src={`/${state.sprite}.png`}></img>
                    </div>
                })}
            </div>
        </div>);
    });

    const team = gameInfo.traitor 
        ? <span style={{color: "red"}}>Moriarty</span>
        : <span style={{color: "blue"}}>Sherlock</span>;

    const ownHand = <div className="center">
        <p>Main personnelle</p>
        <div style={{width: "80vw", display: "flex", flexWrap: "wrap"}}>
            {currentGameInfo.cards.map((x, i) => <div
                className={`card ${cardDisplayStates.get(base.pseudo)!.get(x.id)!.className === 'flipped' ? 'flipped' : ''}`}
                key={`card.${i}`}
            >
                <img src={`/${x.value}.png`}></img>
            </div>)}
        </div>
        <p>Vous êtes dans l'équipe {team}</p>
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
                <p>Mains adverses</p>
                {opponentNames.map((p, i) => <button 
                    disabled={disabled} 
                    key={`player.${i}`} 
                    onClick={() => base.socket.send(shared.create_message("changeHand", { player: p }))}
                >
                    {p}
                </button>)}
                <p>Fils coupés : {cablesDisplay} / {players.size}</p>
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