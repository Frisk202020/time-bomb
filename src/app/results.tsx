import { Dispatch, JSX, SetStateAction } from "react";
import shared from "@/shared";
import open_socket from "./open_socket";

interface Content {
    color: string,
    text: string
}

function fn(x: boolean|null): Content {
    if (x === null) return {
        color: "black",
        text: "La partie a été interrompue"
    }

    return {
        color: x ? 'red' : 'blue',
        text: `L'équipe de ${x ? "Moriarty" : "Sherlock"} a gagné !`
    };
}

export default function Results(
    { traitorsWon, pseudo, display } : { traitorsWon: boolean|null, pseudo: string, display: Dispatch<SetStateAction<JSX.Element>> }
) {
    const content = fn(traitorsWon);

    return <>
        <p style={{color: content.color}}>{content.text}</p>
        <button onClick={() => {
            const socket = open_socket(window, display);
            socket.onopen = () => socket.send(shared.create_message("connect", { pseudo }));
        }}>Nouvelle partie</button>
    </>;
}  