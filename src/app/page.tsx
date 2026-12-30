"use client"

import shared from "@/shared";
import { useEffect, useState } from "react";
import Lobby from "./lobby";

export default function Home() {
    let player_pseudo: string = "";

    const [display, setDisplay] = useState(<p>Connecting...</p>);

    useEffect(() => {
        const protocol = window.location.protocol === 'http:' ? 'ws' : 'wss';
        const ws = new WebSocket(`${protocol}://${window.location.hostname}:8080`);

        ws.onopen = () => setDisplay(<form onSubmit={(ev) => {
            ev.preventDefault();
            
            const formData = new FormData(ev.currentTarget);
            const pseudo = formData.get("pseudo");
            if (pseudo === null) return;

            player_pseudo = pseudo.toString();
            const data = JSON.stringify({ 
                event: "connect", 
                content: { pseudo: player_pseudo }
            });

            ws.send(data);
        }}>
            <label htmlFor="pseudo">Pseudo</label>
            <input style={{
                marginTop: "1vh",
                marginBottom: "3vh"
            }} name="pseudo" required={true}></input>
            <button type="submit">Se connecter</button>
        </form>);

        ws.onmessage = (msg) => {
            const lobbyData = shared.parse("lobby", msg);
            if (lobbyData === null) return;

            const base = { pseudo: player_pseudo, socket: ws, display: setDisplay };
            setDisplay(<Lobby base={base} players={lobbyData.players} master={lobbyData.master}></Lobby>);
        }  

        ws.onerror = (err) => {
            console.error(JSON.stringify(err));
        }
    }, []);

    return display;
}
