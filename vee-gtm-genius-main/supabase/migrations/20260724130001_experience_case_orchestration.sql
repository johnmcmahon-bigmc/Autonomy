-- Conversation-to-case linking and execution case lookup are internal
-- orchestration operations. Browser clients receive case data through the
-- organisation-scoped case workspace APIs instead.
REVOKE EXECUTE ON FUNCTION public.link_case_conversation(uuid,uuid,uuid,text) FROM anon;
REVOKE EXECUTE ON FUNCTION public.case_reference_for_execution(uuid) FROM anon;
GRANT EXECUTE ON FUNCTION public.link_case_conversation(uuid,uuid,uuid,text) TO service_role;
GRANT EXECUTE ON FUNCTION public.case_reference_for_execution(uuid) TO service_role;
