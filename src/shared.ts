import { Dispatch, JSX, SetStateAction } from "react";
import { MessageEvent as ServerMessage } from "ws";
import z from "zod";

const event_parser = {
    connect: z.object({
        pseudo: z.string()
    }),
    
    lobby: z.object({
        players: z.number().min(1),
        master: z.string()
    }),

    start: z.object({})
}

type EventParser = typeof event_parser;
type EventKey = keyof EventParser;
type EventValue<K extends EventKey> = z.infer<EventParser[K]>;

export interface BaseParams {
    pseudo: string,
    socket: WebSocket,
    display: Dispatch<SetStateAction<JSX.Element>>
}

const shared = {
    serverPort: 8080,

    create_message: <K extends EventKey>(event: K, content: EventValue<K>) => JSON.stringify({
        event, content
    }),

    parse: <K extends EventKey>(event: K, msg: ServerMessage|MessageEvent): EventValue<K>|null => {
        const data = JSON.parse(msg.data.toString());
        if (data.event !== event) return null;

        const parser = event_parser[event];
        const parsed = parser.safeParse(data.content);
        if (!parsed.success) return null;

        return parsed.data as z.infer<EventParser[K]>;
    },
}

export default shared;