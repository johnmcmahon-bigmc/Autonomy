# XFlow node progression diagnosis

The service-level XFlow can render every Canvas node as pending even while the selected execution is running. The visual symptom is an execution timeline containing the correct node labels and ordering but only empty status circles.

The current frontend obtains the immutable Canvas snapshot and the node-execution states through two independent RPCs. It ignores both RPC errors. If the node-execution RPC is missing, has the obsolete UUID Clerk-user signature, is absent from the PostgREST schema cache or fails its organisation check, the Canvas still renders while every node defaults to `pending`.

The corrective implementation replaces those two partially successful requests with one organisation-scoped RPC that returns the immutable Canvas snapshot, execution status and node executions together. The frontend surfaces retrieval failures rather than misrepresenting them as pending work.
