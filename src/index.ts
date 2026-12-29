import { WebSocket, WebSocketServer } from "ws";
import shared from "./shared";
import { randomUUID, UUID } from "crypto";

interface Player {
    id: UUID,
    socket: WebSocket,
    pseudo: string,
    joined: number
}

const players: Map<string, Player> = new Map();
const server = new WebSocketServer({ port: shared.serverPort });

const broadcast = (msg: string) => players.values().forEach((p) => p.socket.send(msg));
const get_master = () => players.values().toArray().filter((p) => p.joined != -1).sort((a, b) => a.joined - b.joined)[0];
const lobby_message = (master: string) => shared.create_message("lobby", { players: players.size, master })

function logout(player: Player) {
    players.delete(player.id);
    
    const master = get_master();
    if (master === undefined) return;

    const msg = lobby_message(master.pseudo);
    broadcast(msg);
}

server.on("connection", (socket) => {
    const id = randomUUID();
    const player = { id, socket, pseudo: "", joined: -1 };

    socket.onmessage = (msg) => {
        try {
            const data = JSON.parse(msg.data.toString());
            switch(data.event) {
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
                    if (get_master().id === id) broadcast(shared.create_message("start", {}));

                    break;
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