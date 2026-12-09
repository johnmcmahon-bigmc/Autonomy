-- Add unique constraints to knowledge_entities table to support upsert operations
ALTER TABLE public.knowledge_entities 
ADD CONSTRAINT knowledge_entities_entity_id_product_id_key 
UNIQUE (entity_id, product_id);

-- Add unique constraint to knowledge_relationships table to support upsert operations  
ALTER TABLE public.knowledge_relationships
ADD CONSTRAINT knowledge_relationships_source_target_type_key
UNIQUE (source_entity_id, target_entity_id, relationship_type);