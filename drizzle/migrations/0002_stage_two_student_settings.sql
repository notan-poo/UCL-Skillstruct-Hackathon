ALTER TABLE public.sessions ADD COLUMN personality text NOT NULL DEFAULT 'curious' CHECK (personality IN ('curious', 'stubborn', 'forgetful', 'overconfident', 'distracted'));
ALTER TABLE public.sessions ADD COLUMN prior_knowledge text NOT NULL DEFAULT 'little' CHECK (prior_knowledge IN ('none', 'little', 'some'));
COMMENT ON COLUMN public.sessions.personality IS 'Lesson-specific student behaviour; never changes evaluator correctness authority.';
COMMENT ON COLUMN public.sessions.prior_knowledge IS 'Familiarity setting, not permission to invent subject knowledge.';