import shared, { SetDisplay } from "@/shared";
import Lobby from "./lobby";

export default function open_socket(window: Window, display: SetDisplay) {
    const protocol = window.location.protocol === 'http:' ? 'ws' : 'wss';
    const ws = new WebSocket(`${protocol}://${window.location.hostname}:8080`);

    ws.onmessage = (msg) => {
        const lobbyData = shared.parse("lobby", msg);
        if (lobbyData === null) return;

        const base = { pseudo: lobbyData.pseudo, socket: ws, display };
        display(<Lobby base={base} players={lobbyData.players} master={lobbyData.master}></Lobby>);
    }  

    ws.onerror = (err) => {
        console.error(JSON.stringify(err));
    }

    return ws;
}