import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { publicationOrigin } from '../_shared/presenceOrigins.ts';
import { createPublishEstablishmentSiteHandler } from './handler.ts';

const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
const siteOrigin = publicationOrigin(supabaseUrl, Deno.env.get('PUBLIC_SITE_ORIGIN'));

const admin = createClient(supabaseUrl, serviceRoleKey);

const handler = siteOrigin ? createPublishEstablishmentSiteHandler({
  siteOrigin,
  async getUserFromToken(token) {
    const { data, error } = await admin.auth.getUser(token);
    if (error || !data.user) return null;
    return { id: data.user.id };
  },
  async getOwnerSiteByUser(userId, action) {
    const { data: profile, error: profileError } = await admin
      .from('profiles')
      .select('id, company_id, role, business_slug, business_name, user_type, region, address_street, phone, instagram_handle, logo_url, cover_photo_url, public_booking_enabled')
      .eq('id', userId)
      .maybeSingle();
    if (profileError) throw profileError;
    if (!profile || profile.role !== 'owner') return null;
    const companyId = profile.id;
    const [siteResult, servicesResult, teamResult] = action === 'unpublish' ? [] : await Promise.all([
      admin
        .from('establishment_sites')
        .select('published, presence_enabled, published_config')
        .eq('company_id', companyId)
        .maybeSingle(),
      admin
        .from('services')
        .select('id, name, description, price, duration_minutes, image_url')
        .eq('user_id', companyId)
        .eq('active', true),
      admin.from('team_members').select('id').eq('user_id', companyId).eq('active', true).is('deleted_at', null).limit(1),
    ]);
    const site = siteResult?.data;
    const services = servicesResult?.data;
    const team = teamResult?.data;
    if (action !== 'unpublish' && (
      siteResult?.error || servicesResult?.error || teamResult?.error ||
      typeof site?.published !== 'boolean' || typeof site?.presence_enabled !== 'boolean' ||
      (site.published && (!site.published_config || typeof site.published_config !== 'object' || Array.isArray(site.published_config))) ||
      !Array.isArray(services) || !Array.isArray(team)
    )) throw new Error('site_read_failed');
    return {
      companyId,
      role: profile.role,
      slug: profile.business_slug || null,
      name: profile.business_name || 'Estabelecimento',
      kind: profile.user_type === 'beauty' ? 'beauty' : profile.user_type === 'studio' ? 'studio' : 'barber',
      region: profile.region === 'PT' ? 'PT' : 'BR',
      address: profile.address_street || '',
      phone: profile.phone || undefined,
      instagram: profile.instagram_handle || undefined,
      logo: profile.logo_url || undefined,
      cover: profile.cover_photo_url || undefined,
      bookingEnabled: profile.public_booking_enabled !== false && Boolean(team?.length),
      presenceEnabled: site?.presence_enabled === true,
      published: site?.published === true,
      publishedConfig: (site?.published_config as Record<string, unknown> | null) || null,
      services: (services || []).map(item => ({
        id: item.id,
        name: item.name,
        description: item.description || undefined,
        price: Number(item.price || 0),
        duration: Number(item.duration_minutes || 0),
        image: item.image_url || undefined,
      })),
    };
  },
  async listPublishedSlugs() {
    const { data, error } = await admin.rpc('list_published_site_slugs');
    if (error || !Array.isArray(data)) throw new Error('sitemap_read_failed');
    return data;
  },
  async uploadPublishedFile(path, content, contentType) {
    const { error } = await admin.storage
      .from('published-sites')
      .upload(path, new Blob([content], { type: contentType }), { contentType, upsert: true });
    if (error) throw error;
  },
  async removePublishedPrefix(prefix, explicit) {
    const bucket = admin.storage.from('published-sites');
    const homepage = `${prefix}.html`;
    if (explicit) {
      const { error } = await bucket.remove([homepage]);
      if (error) throw error;
    }
    const { data: nested, error: listError } = await bucket.list(`${prefix}/servico`);
    if (listError || !Array.isArray(nested)) throw new Error('storage_read_failed');
    const paths = nested.map(item => `${prefix}/servico/${item.name}`);
    if (!explicit) paths.unshift(homepage);
    if (!paths.length) return;
    const { error } = await bucket.remove(paths);
    if (error) throw error;
  },
}): () => new Response(null, { status: 503 });

Deno.serve(handler);
