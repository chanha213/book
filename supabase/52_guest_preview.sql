-- 52. 로그인 전 구경: 중고 매물 목록 (위치 · 메모 · 연락처는 빼요)
--     공개 독후감은 50_seo_reviews.sql의 seo_reviews(앞부분 300자)를 그대로 써요
create or replace function public.market_preview(p_limit int default 120) returns jsonb
language sql stable security definer set search_path = public, private, pg_temp as $$
  select coalesce(jsonb_agg(x order by x->>'created_at' desc), '[]') from (
    select jsonb_build_object('id', l.id, 'seller', l.seller, 'nick', p.nick, 'official', coalesce(p.is_official, false),
      'isbn', l.isbn, 'book', jsonb_build_object('title', l.book->>'title', 'authors', coalesce(l.book->'authors', '[]'::jsonb), 'cover', l.book->>'cover', 'publisher', l.book->>'publisher'),
      'cond', l.cond, 'price', l.price, 'offer', l.offer, 'meet', l.meet, 'ship', l.ship, 'photos', coalesce(to_jsonb(l.photos), '[]'::jsonb),
      'status', l.status, 'buyback', coalesce(l.buyback, false), 'created_at', l.created_at) x
    from public.listings l join public.profiles p on p.id = l.seller
    where l.status in ('on', 'reserved') and not coalesce(p.under14, false)
      and not exists (select 1 from private.mod_hidden h where h.kind = 'listing' and h.owner = l.seller and h.ref = l.id::text)
    order by l.created_at desc
    limit least(greatest(coalesce(p_limit, 120), 1), 300)) s
$$;
revoke all on function public.market_preview(int) from public;
grant execute on function public.market_preview(int) to anon, authenticated;
