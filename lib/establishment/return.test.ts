import { describe, expect, it } from 'vitest';
import { defaultConfig, normalizeSiteConfig, type SiteData } from './model';
import { renderPublicSiteHtml } from './prerender';

const data: SiteData = { name:'Casa fictícia', slug:'casa-teste', id:'casa', region:'BR', kind:'barber', demo:false, address:'Rua Teste', services:[], team:[], hours:[], reviews:[], gallery:[], reviewCount:0 };
const defaults = defaultConfig(data);
const parse = (googleReviewUrl: string) => normalizeSiteConfig({ primaryAction:'visit', googleReviewUrl }, defaults);

describe('Presença • vínculo manual com o Google', () => {
  it.each(['https://g.page/r/Ab_CD-123/review','https://search.google.com/local/writereview?placeid=ChIJabc_123'])('preserva %s', url => {
    expect(parse(url)).toMatchObject({ primaryAction:'visit', googleReviewUrl:url });
  });
  it.each(['http://g.page/r/abc/review','https://g.page@evil.test/r/abc/review','https://g.page.evil.test/r/abc/review','https://g.page/r/abc/review?token=bad','https://g.page/r/%2F/review','https://search.google.com/local/writereview?placeid=A&next=test','https://g.page/r/abc/review#private'])('descarta %s', url => {
    expect(parse(url).googleReviewUrl).toBeUndefined();
  });
  it('não promete horário sem catálogo', () => {
    expect(renderPublicSiteHtml({ data, config:defaults, origin:'https://example.test' })).not.toMatch(/Agendar agora|reserve seu horário/i);
  });
});
