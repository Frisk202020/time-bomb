import { MessageEvent as ServerMessage } from "ws";
import z from "zod";

const event_parser = {
    connect: z.object({
        pseudo: z.string()
    }),
    
    lobby: z.object({
        players: z.number().min(1),
        master: z.string()
    })
}

type EventParser = typeof event_parser;
type EventKey = keyof EventParser;
type EventValue<K extends EventKey> = z.infer<EventParser[K]>;

const shared = {
    serverPort: 8080,

    create_message: <K extends EventKey>(event: K, content: EventValue<K>) => JSON.stringify({
        event, content
    }),

    parse: <K extends EventKey>(event: K, msg: ServerMessage|MessageEvent): EventValue<K> => {
        const data = JSON.parse(msg.data.toString());
        if (data.event !== event) throw new Error(`Found unexpected event : ${data.event}`);

        const parser = event_parser[event];
        const parsed = parser.safeParse(data.content);
        if (!parsed.success) throw new Error(`Received unexpected content for event ${event} : ${JSON.stringify(data.content)}`);

        return parsed.data as z.infer<EventParser[K]>;
    },
    
    silent_fail: (fn: () => void) => {
        try {
            fn();
        } catch(e) {
            console.log(e);
        }
    }
}

export default shared;