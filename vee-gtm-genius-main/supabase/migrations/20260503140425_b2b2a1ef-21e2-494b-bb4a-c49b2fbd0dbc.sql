UPDATE star_library SET cover_image_url = sub.cover_image_url
FROM (
  SELECT DISTINCT ON (from_library_id) from_library_id, cover_image_url
  FROM star_definitions
  WHERE from_library_id IS NOT NULL AND cover_image_url IS NOT NULL
  ORDER BY from_library_id, created_at DESC
) sub
WHERE star_library.id = sub.from_library_id;