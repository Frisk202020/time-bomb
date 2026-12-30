import { WebSocket, WebSocketServer } from "ws";
import shared, { Card, EventKey } from "./shared";
import { randomInt, randomUUID, UUID } from "crypto";

interface Player {
    id: UUID,
    socket: WebSocket,
    pseudo: string,
    joined: number,
    ready: boolean
}

const players: Map<UUID, Player> = new Map();
const server = new WebSocketServer({ port: shared.serverPort });

const broadcast = (msg: string) => players.values().forEach((p) => p.socket.send(msg));
const get_master = () => players.values().toArray().filter((p) => p.joined != -1).sort((a, b) => a.joined - b.joined)[0];
const lobby_message = (master: string) => shared.create_message("lobby", { players: players.size, master });

function logout(player: Player) {
    players.delete(player.id);
    
    const master = get_master();
    if (master === undefined) return;

    const msg = lobby_message(master.pseudo);
    broadcast(msg);
}

interface PlayerGameData {
    cards: Map<UUID, Card>,
    traitor: boolean
}

type Game = Map<UUID, PlayerGameData>;

function generate_game(): Game {
    const game = new Map<UUID, PlayerGameData>();

    for (const p of players.values()) {
        const cards = new Map<UUID, Card>();

        for (let i = 0; i < 5; i++) 
            cards.set(randomUUID(), shared.cards[randomInt(shared.cards.length)]);

        game.set(p.id, { cards, traitor: randomInt(1) === 1 });
    }

    return game;
}

let game: Game|null = null;

server.on("connection", (socket) => {
    const id = randomUUID();
    const player = { id, socket, pseudo: "", joined: -1, ready: false };
    let scissors_holder: UUID|null = null;

    socket.onmessage = (msg) => {
        try {
            const data = JSON.parse(msg.data.toString());
            switch(data.event as EventKey) {
                case "connect":
                    const connectData = shared.parse("connect", msg);
                    if (connectData === null) return;

                    player.pseudo = connectData.pseudo;
                    player.joined = Date.now();

                    const current_master = get_master()?.pseudo;
                    if (current_master !== undefined) {
                        const b_msg = shared.create_message("lobby", { players: players.size + 1, master: current_master });
                        broadcast(b_msg);
                    }

                    players.set(id, player);

                    const master = get_master();
                    socket.send(lobby_message(master.pseudo));
                    break;

                case "start":
                    if (get_master().id !== id) break;

                    game = generate_game();

                    for (const p of players.values()) {
                        const x = players.keys().map((k) => ({
                            pseudo: players.get(k)!.pseudo,
                            cards: game!.get(k)!.cards.keys().toArray()
                        })).toArray();

                        const gameData = game.get(p.id)!;
                        p.socket.send(shared.create_message("gameInfo", {
                            cards: gameData.cards.values().toArray(),
                            players: x,
                            traitor: gameData.traitor
                        }));
                    }

                    break;

                case "ready":
                    player.ready = true;

                    if (players.values().every((p) => p.ready)) {
                        const sHolder = players.values().toArray()[randomInt(players.size)];
                        scissors_holder = sHolder.id;
                        sHolder.socket.send(shared.create_message("scissors", {}));
                    }

                    break;

                case "changeHand":
                    if (id !== scissors_holder) break;

                    const handData = shared.parse("changeHand", msg)
                    if (handData !== null) 
                        broadcast(shared.create_message("changeHand", handData));

                    break;

                case "selectCard":
                    if (id !== scissors_holder) break;

                    const cardData = shared.parse("selectCard", msg);
                    console.log(cardData)
                    if (cardData !== null) 
                        broadcast(shared.create_message("selectCard", cardData));
            }
        } catch(e) {
            console.log("Ignored msg : " + msg.data);
        }
    };

    const logout_player = () => logout(player);
    socket.onclose = () => logout_player();
    socket.onerror = (err) => {
        console.log(err);
        logout_player();
    }
});