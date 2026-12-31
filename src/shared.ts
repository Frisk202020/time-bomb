import { Dispatch, JSX, SetStateAction } from "react";
import { MessageEvent as ServerMessage } from "ws";
import z from "zod";

const cards = ["Blank", "Cable", "Bomb"] as const;
const playersCardInfo = z.array(z.object({
    pseudo: z.string(),
    cards: z.array(z.uuid())
}));
const ownCardInfo = z.array(z.object({
    id: z.uuid(),
    value: z.enum(cards)
}));

const event_parser = {
    connect: z.object({
        pseudo: z.string()
    }),
    
    lobby: z.object({
        pseudo: z.string(),
        players: z.number().min(1),
        master: z.string()
    }),

    gameInfo: z.object({
        players: playersCardInfo,
        cards: ownCardInfo,
        traitor: z.boolean()
    }),

    nextRound: z.object({
        players: playersCardInfo,
        cards: ownCardInfo,
        scissors: z.string()
    }),

    start: z.object({}),
    ready: z.object({}),
    scissors: z.object({}),

    changeHand: z.object({
        player: z.string()
    }),

    selectCard: z.object({
        card: z.uuid()
    }),

    cutCard: z.object({
        player: z.string(),
        card: z.uuid()
    }),

    cutCardResult: z.object({
        player: z.string(),
        card: z.uuid(),
        result: z.enum(cards)
    })
};

type EventParser = typeof event_parser;
export type EventKey = keyof EventParser;
type EventValue<K extends EventKey> = z.infer<EventParser[K]>;

const shared = {
    serverPort: 8080,
    cards,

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

export type SetDisplay = Dispatch<SetStateAction<JSX.Element>>;
export interface BaseParams {
    pseudo: string,
    socket: WebSocket,
    display: SetDisplay
}

export type Card = typeof shared.cards[number];
export interface RoundCardInfo {
    players: z.infer<typeof playersCardInfo>,
    cards: z.infer<typeof ownCardInfo>
}
export type GameInfo = z.infer<typeof event_parser.gameInfo>