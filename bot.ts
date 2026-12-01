/* eslint-disable @typescript-eslint/no-floating-promises */

import {Telegraf, Markup, Telegram} from "telegraf";
import Workflow from "./workflow";
import workflow from "./workflow";
import {match} from "ts-pattern";
import {VoteType} from "./VoteType";
import { callbackQuery } from "telegraf/filters";
import { CallbackQuery } from "telegraf/typings/core/types/typegram";

const groupId = process.env.PREDLOJKA_CHAT_ID;
if (!groupId) {
    throw new Error("PREDLOJKA_CHAT_ID is not set");
}

const token = process.env.TELEGRAM_BOT_TOKEN
if (!token) {
    throw new Error('TELEGRAM_BOT_TOKEN must be provided!')
}

const apiRoot = (process.env.TELEGRAM_API_URL ?? 'https://api.telegram.org').trim().replace(/\/+$/, '')
if (!['https://api.telegram.org', 'https://api.phenogram.io'].includes(apiRoot)) {
    throw new Error('TELEGRAM_API_URL must be the official or Phenogram HTTPS origin')
}
const bot = new Telegraf(token, { telegram: { apiRoot } })

bot.action(['👍', '👎'], async (ctx) => {
    const query = ctx.callbackQuery as CallbackQuery.DataQuery;
    if (!ctx.has(callbackQuery("data"))) {
        return;
    }

    const message = query.message;

    if (!message) {
        return;
    }

    const messageId = message.message_id;
    const vote = query.data;
    const voterId = query.from.id;

    const voteType = match(vote)
        .with('👍', () => VoteType.UP)
        .with('👎', () => VoteType.DOWN)
        .otherwise(() => undefined);

    if (!voteType) {
        return;
    }

    try {
        await workflow.vote(messageId, voterId, voteType);
    } catch (e) {
        console.error(e);
    }
});

bot.start((ctx) => ctx.reply('Hello'))
bot.help((ctx) => ctx.reply('Help message'))
bot.on('message', async (ctx) => {
    if (!ctx.message) {
        return;
    }

    if (ctx.message.chat.id < 0) {
        return;
    }

    const chatMember = await bot.telegram.getChatMember(groupId, ctx.message.from.id);

    console.log(`New message. Author ${ctx.message.from.username} (${ctx.message.from.id}). Member status: ${chatMember.status}`);
    console.log(chatMember);


    if (chatMember.status === "left" || chatMember.status === "kicked") {
        return;
    }

    try {
        const copiedMessage = await ctx.telegram.copyMessage(
            groupId,
            ctx.message.chat.id,
            ctx.message.message_id,
        );

        await workflow.startPostWorkflow(
            copiedMessage.message_id,
            ctx.message.from.id,
        )
    } catch (e) {
        console.error('Error', e);
    }
});

bot.launch()
console.log('Running...');

// Enable graceful stop
process.once('SIGINT', () => bot.stop('SIGINT'))
process.once('SIGTERM', () => bot.stop('SIGTERM'))
