"use client"

import { useEffect, useState } from "react";
import open_socket from "./open_socket";

export default function Home() {
    let player_pseudo: string = "";

    const [display, setDisplay] = useState(<p>Connecting...</p>);

    useEffect(() => {
        const ws = open_socket(window, setDisplay);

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

            console.log("connect");
            ws.send(data);
        }}>
            <label htmlFor="pseudo">Pseudo</label>
            <input style={{
                marginTop: "1vh",
                marginBottom: "3vh"
            }} name="pseudo" required={true}></input>
            <button type="submit">Se connecter</button>
        </form>);
    }, []);

    return display;
}
