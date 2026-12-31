import { WebSocket, WebSocketServer } from "ws";
import shared, { Card, EventKey, RoundCardInfo } from "./shared";
import { randomInt, randomUUID, UUID } from "crypto";
import z from "zod";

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

function generate_pool(players: number): Map<UUID, Card> {
    const out = new Map<UUID, Card>();

    out.set(randomUUID(), "Bomb");
    for (let i = 0; i < players; i++) out.set(randomUUID(), "Cable");
    for (let i = 0; i < 4 * players - 1; i++) out.set(randomUUID(), "Blank");

    return out;
}

function hand_size(cards: Map<UUID, Card>) {
    const n = cards.size;

    if (n % 5 === 0) return 5;
    if (n % 4 === 0) return 4;
    if (n % 3 === 0) return 3;
    if (n % 2 === 0) return 2;

    throw new Error("Can't decide hand size for pool size " + n);
}

function shuffle(cards: Map<UUID, Card>): Map<string, Map<UUID, Card>> {
    const players_left = Array<string>();
    const round = new Map<string, Map<UUID, Card>>();
    const size = hand_size(cards);

    for (const p of players.values()) {
        players_left.push(p.pseudo);
        round.set(p.pseudo, new Map<UUID, Card>());
    }

    for (const [k, v] of cards.entries()) {
        const i = randomInt(players_left.length);
        const x = round.get(players_left[i])!;
        x.set(k, v);

        if (x.size === size) players_left.splice(i, 1);
    }

    return round;
}

function cards_view(cards: Map<string, Map<UUID, Card>>, self: string): RoundCardInfo {    
    const global = players.values().map((p) => {                                            
        return {
            pseudo: p.pseudo,
            cards: cards!.get(p.pseudo)!.keys().toArray()
        };
    }).toArray();

    return {
        players: global,
        cards: cards.get(self)!.entries().map(([k, v]) => ({ id: k, value: v})).toArray()
    }
}

let pool: Map<UUID, Card>|null = null;
let cards: Map<string, Map<UUID, Card>>|null = null; 
let traitors = new Set<string>();

let scissors_holder: UUID|null = null;
let roundId = 0;
let roundProgress = 1;

server.on("connection", (socket) => {
    const id = randomUUID();
    const player = { id, socket, pseudo: "", joined: -1, ready: false };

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

                    pool = generate_pool(players.size);
                    cards = shuffle(pool);

                    const players_left = players.keys().toArray();
                    for (let i = 0; i < 2; i++) {
                        const pId = randomInt(players_left.length);

                        traitors.add(players_left[pId]);
                        players_left.splice(pId, 1);
                    }

                    for (const p of players.values()) {
                        const cardInfo = cards_view(cards, p.pseudo);

                        p.socket.send(shared.create_message("gameInfo", {
                            players: cardInfo.players,
                            cards: cardInfo.cards,
                            traitor: traitors.has(p.id)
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

                    const handData = shared.parse("changeHand", msg);
                    if (handData !== null) 
                        broadcast(shared.create_message("changeHand", handData));

                    break;

                case "selectCard":
                    if (id !== scissors_holder) break;

                    const cardData = shared.parse("selectCard", msg);
                    if (cardData !== null) 
                        broadcast(shared.create_message("selectCard", cardData));

                case "cutCard":
                    if (id !== scissors_holder || pool === null || cards === null) break;

                    const cutData = shared.parse("cutCard", msg);
                    if (cutData === null) break;

                    const nextPlayer = players.values().find((p) => p.pseudo === cutData.player);
                    if (nextPlayer === undefined) break;

                    const card = cards.get(cutData.player)!.get(cutData.card as UUID)!;
                    pool.delete(cutData.card as UUID);
                    
                    const result = {
                        player: cutData.player,
                        card: cutData.card,
                        result: card
                    };

                    broadcast(shared.create_message("cutCardResult", result));
                    new Promise((r) => setTimeout(r, 3000)).then(
                        () => {
                            if (roundProgress === players.size) {
                                if (roundId === 3) {
                                    // END GAME
                                }

                                roundId++;
                                roundProgress = 0;
                                cards = shuffle(pool!);
                                scissors_holder = nextPlayer.id;

                                for (const p of players.values()) {
                                    const cardInfo = cards_view(cards, p.pseudo);

                                    p.socket.send(shared.create_message("nextRound", {
                                        players: cardInfo.players,
                                        cards: cardInfo.cards,
                                        scissors: nextPlayer.pseudo
                                    }));
                                }
                            } else {
                                roundProgress++;
                                scissors_holder = nextPlayer.id;
                                nextPlayer.socket.send(shared.create_message("scissors", {}));
                            }
                        }
                    );
            }
        } catch(e) {
            console.log(e)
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