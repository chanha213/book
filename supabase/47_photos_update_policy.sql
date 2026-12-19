-- 47. photos 저장소: 내 폴더의 파일 덮어쓰기 허용
--     앱은 사진을 upsert(덮어쓰기)로 올려요. 이미 올라간 파일을 다시 올리면 UPDATE 권한이 필요한데 없어서
--     독후감 사진이 400(RLS)으로 계속 실패했어요 (같은 요청이 동기화 때마다 되풀이).
drop policy if exists "photos update own" on storage.objects;
create policy "photos update own" on storage.objects for update to authenticated
  using (bucket_id = 'photos' and (storage.foldername(name))[1] = (auth.uid())::text)
  with check (bucket_id = 'photos' and (storage.foldername(name))[1] = (auth.uid())::text);
