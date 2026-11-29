'use client';

import { useState, type FormEvent } from 'react';
import { Copy, useBodhiMartLanguage } from '../app/bodhimart/language';

const topics = {
  general: ['General enquiry', 'सामान्य पूछताछ'],
  'farmer-help': ['Farmer or SHG help', 'किसान या समूह सहायता'],
  partnership: ['Partnership', 'साझेदारी'],
  institutional: ['Government or institutional enquiry', 'सरकारी या संस्थागत पूछताछ'],
  investor: ['Investor enquiry', 'निवेशक पूछताछ'],
  research: ['Research collaboration', 'शोध सहयोग'],
  media: ['Media enquiry', 'मीडिया पूछताछ'],
  support: ['Website or account support', 'वेबसाइट या खाता सहायता'],
  documents: ['Company documents', 'कंपनी के दस्तावेज़'],
} as const;

export default function ContactEnquiry({ topic }: { topic: string }) {
  const language = useBodhiMartLanguage();
  const [prepared, setPrepared] = useState(false);
  const initialTopic = Object.prototype.hasOwnProperty.call(topics, topic) ? topic : 'general';
  const i = language === 'hi' ? 1 : 0;

  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const topic = String(form.get('topic')) as keyof typeof topics;
    const subject = 'Bodhi Rural — ' + topics[topic][0];
    const body = ['Name: ' + form.get('name'), 'Reply email: ' + form.get('email'), '', String(form.get('message'))].join('\n');
    setPrepared(true);
    window.location.href = 'mailto:ceo@brlps.co.in?subject=' + encodeURIComponent(subject) + '&body=' + encodeURIComponent(body);
  }

  return <section id="enquiry" className="mx-auto max-w-3xl space-y-4 px-4 py-10 text-[#14532d] sm:px-8">
    <h2 className="text-3xl font-bold"><Copy en="Prepare an enquiry" hi="पूछताछ तैयार करें" /></h2>
    <p><Copy en="Choose a topic and describe what you need. Review and send the draft from your email app." hi="विषय चुनें और अपनी ज़रूरत बताएँ। मसौदा देखकर अपने ईमेल ऐप से भेजें।" /></p>
    <form onSubmit={prepare} className="space-y-3 rounded-xl border border-[#dce2d7] bg-[#faf8f2] p-5">
      <label className="block font-semibold"><Copy en="Topic" hi="विषय" />
        <select key={initialTopic} name="topic" defaultValue={initialTopic} className="bg-white">
          {Object.entries(topics).map(([key, label]) => <option key={key} value={key}>{label[i]}</option>)}
        </select>
      </label>
      <label className="block font-semibold"><Copy en="Name" hi="नाम" /><input name="name" autoComplete="name" required maxLength={100} className="bg-white" /></label>
      <label className="block font-semibold"><Copy en="Reply email" hi="जवाब के लिए ईमेल" /><input name="email" type="email" autoComplete="email" required maxLength={254} className="bg-white" /></label>
      <label className="block font-semibold"><Copy en="Message" hi="संदेश" /><textarea name="message" rows={5} maxLength={1200} required className="mt-2 block w-full rounded-lg border border-gray-300 bg-white p-3" /></label>
      <button type="submit" className="min-h-11 rounded-lg bg-[#14532d] px-4 font-semibold text-white"><Copy en="Open email draft" hi="ईमेल मसौदा खोलें" /></button>
      {prepared && <p role="status"><Copy en="Send the draft from your email app. You can also email ceo@brlps.co.in directly." hi="अपने ईमेल ऐप से मसौदा भेजें। आप सीधे ceo@brlps.co.in पर भी ईमेल कर सकते हैं।" /></p>}
    </form>
  </section>;
}
