'use strict';
/*
 * Optional WhatsApp Business Cloud API sender. Without WA_CLOUD_TOKEN and WA_PHONE_NUMBER_ID
 * nothing is sent, and the site relies on free wa.me click-to-chat links instead.
 * Meta only allows business-initiated messages through approved templates; set
 * WA_TEMPLATE_NEW_BOOKING / WA_TEMPLATE_STATUS to template names whose body has one
 * {{1}} variable, and the full message text is passed into it.
 */
const GRAPH = 'https://graph.facebook.com/v21.0';

function createWhatsApp(env, log) {
  const token = env.WA_CLOUD_TOKEN;
  const phoneId = env.WA_PHONE_NUMBER_ID;
  const enabled = Boolean(token && phoneId);

  async function send(to, text, template) {
    if (!enabled) return { sent: false, reason: 'cloud-api-not-configured' };
    const digits = String(to || '').replace(/\D/g, '');
    if (!digits) return { sent: false, reason: 'no-number' };
    const body = template
      ? { messaging_product: 'whatsapp', to: digits, type: 'template', template: { name: template, language: { code: env.WA_TEMPLATE_LANG || 'en' }, components: [{ type: 'body', parameters: [{ type: 'text', text: text.replace(/\n+/g, ' | ').slice(0, 1000) }] }] } }
      : { messaging_product: 'whatsapp', to: digits, type: 'text', text: { body: text.slice(0, 4000) } };
    try {
      const res = await fetch(GRAPH + '/' + encodeURIComponent(phoneId) + '/messages', {
        method: 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(10000)
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        log.warn({ status: res.status, err: json && json.error && json.error.message }, 'WhatsApp send failed');
        return { sent: false, reason: (json.error && json.error.message) || 'http-' + res.status };
      }
      return { sent: true, id: json.messages && json.messages[0] && json.messages[0].id };
    } catch (e) {
      log.warn({ err: e.message }, 'WhatsApp send error');
      return { sent: false, reason: e.message };
    }
  }

  return {
    enabled,
    notifySalon: (text) => send(env.WA_NOTIFY_TO, text, env.WA_TEMPLATE_NEW_BOOKING),
    notifyCustomer: (to, text) => send(to, text, env.WA_TEMPLATE_STATUS),
    autoCustomer: enabled && env.WA_AUTO_CUSTOMER === '1'
  };
}

module.exports = { createWhatsApp };
