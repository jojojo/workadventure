import { randomBytes, randomUUID } from "crypto";
import type { Application, Request, Response } from "express";
import { z } from "zod";
import {
    FRONT_URL,
    GUEST_INVITES_ENABLED,
    GUEST_INVITES_ORIGIN,
    OPENID_TAGS_MAPPING,
    OPID_TAGS_CLAIM,
} from "../enums/EnvironmentVariable";
import { guestInvitationService } from "../services/GuestInvitationService";
import { jwtTokenManager } from "../services/JWTTokenManager";
import { resolveOpenIDTags } from "../services/OpenIDTags";
import { openIDClient } from "../services/OpenIDClient";

async function owner(req: Request): Promise<string> {
    if (!GUEST_INVITES_ENABLED) throw new Error("Disabled");
    const bearer = req.header("authorization");
    if (!bearer?.startsWith("Bearer ")) throw new Error("Authentication required");
    const token = await jwtTokenManager.verifyJWTToken(bearer.slice(7));
    if (!token.accessToken || token.guestInvitationId) throw new Error("Member required");
    const current = await openIDClient.checkTokenAuth(token.accessToken);
    if (!resolveOpenIDTags(current[OPID_TAGS_CLAIM], OPENID_TAGS_MAPPING).includes("editor"))
        throw new Error("Editor required");
    return token.identifier;
}

const createBody = z.object({
    room: z.string().max(2048),
    hours: z.union([z.literal(1), z.literal(8), z.literal(24), z.literal(168)]),
});
const redeemBody = z.object({
    token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
    name: z
        .string()
        .trim()
        .min(1)
        .max(20)
        .regex(/^[^\p{C}<>]+$/u),
});

export function registerGuestInvitationRoutes(app: Application): void {
    app.get("/guest-invites", async (req, res) => {
        res.setHeader("Cache-Control", "no-store");
        try {
            const identity = await owner(req);
            const room = z.string().parse(req.query.room);
            res.json({ invitations: await guestInvitationService.list(identity, room) });
        } catch {
            res.status(403).json({ error: "Invitations unavailable" });
        }
    });
    app.post("/guest-invites", async (req, res) => {
        res.setHeader("Cache-Control", "no-store");
        try {
            const identity = await owner(req);
            const body = createBody.parse(req.body);
            const { invitation, token } = await guestInvitationService.create(identity, body.room, body.hours);
            const link = new URL("/guest", GUEST_INVITES_ORIGIN ?? FRONT_URL);
            link.hash = token;
            res.status(201).json({ invitation, url: link.href });
        } catch {
            res.status(403).json({ error: "Invitation unavailable" });
        }
    });
    app.delete("/guest-invites/:id", async (req, res) => {
        res.setHeader("Cache-Control", "no-store");
        try {
            const identity = await owner(req);
            await guestInvitationService.revoke(z.string().parse(req.params.id), identity);
            res.sendStatus(204);
        } catch {
            res.status(403).json({ error: "Invitation unavailable" });
        }
    });
    app.post("/guest-invites/redeem", async (req, res) => {
        res.setHeader("Cache-Control", "no-store");
        try {
            const body = redeemBody.parse(req.body);
            const invite = await guestInvitationService.redeem(body.token);
            const authToken = await jwtTokenManager.createGuestToken(
                `guest-${randomUUID()}`,
                body.name,
                invite.id,
                invite.expiresAt,
            );
            res.json({ authToken, room: invite.room });
        } catch {
            res.status(403).json({ error: "Invitation expired or revoked" });
        }
    });
    app.get("/guest", (_req, res) => {
        if (!GUEST_INVITES_ENABLED) {
            res.sendStatus(404);
            return;
        }
        guestPage(res);
    });
}

function guestPage(res: Response) {
    const nonce = randomBytes(18).toString("base64");
    res.set({
        "Cache-Control": "no-store",
        "Referrer-Policy": "no-referrer",
        "X-Content-Type-Options": "nosniff",
        "Content-Security-Policy": `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'`,
    });
    res.type("html")
        .send(`<!doctype html><html lang="fr"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Invitation WorkAdventure</title>
<style nonce="${nonce}">body{font:18px system-ui;background:#172038;color:#fff;display:grid;place-items:center;min-height:95vh;margin:0}main{max-width:28rem;padding:2rem}input,button{box-sizing:border-box;font:inherit;width:100%;padding:.8rem;margin:.5rem 0;border-radius:.5rem;border:0}button{background:#7065ee;color:white;cursor:pointer}p{line-height:1.5}#error{color:#ffb8b8}</style>
<main><h1>Bienvenue sur WorkAdventure</h1><p>Vous êtes invité à rejoindre une carte. Indiquez votre prénom pour entrer.</p><form><label for="name">Votre prénom</label><input id="name" name="name" required maxlength="20" autocomplete="given-name"><button>Rejoindre la carte</button></form><p id="error" role="alert"></p></main>
<script nonce="${nonce}">const token=location.hash.slice(1);history.replaceState(null,'','/guest');const form=document.querySelector('form');const error=document.querySelector('#error');if(!/^[A-Za-z0-9_-]{43}$/.test(token)){form.hidden=true;error.textContent='Ce lien est invalide. Demandez une nouvelle invitation.';}form.addEventListener('submit',async(event)=>{event.preventDefault();const button=form.querySelector('button');button.disabled=true;error.textContent='';try{const response=await fetch('/guest-invites/redeem',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({token,name:document.querySelector('#name').value})});if(!response.ok)throw new Error();const result=await response.json();sessionStorage.setItem('guestAuthToken',result.authToken);location.replace(result.room);}catch{error.textContent='Impossible de rejoindre la carte. Vérifiez votre prénom ou demandez un nouveau lien si l’invitation a expiré.';button.disabled=false;}});</script></html>`);
}
