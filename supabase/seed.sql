-- Test Data Seed for SAMPADA Portal (Production)
-- ===================================
--
-- STEP 1: Create these users in Supabase Auth Dashboard FIRST:
-- Go to: https://supabase.com/dashboard/project/musvexzjhqhbjvanpaus/authentication/users
-- Click "Add user" and create each user below with password: TestPass123!
-- Check "Email confirmed" for each user
--
-- USER CREDENTIALS (all lowercase emails):
-- OWNER: owner@owner.sampada.test
-- PRODUCER: producer@producer.sampada.test
-- DIRECTOR: director@director.sampada.test
-- FAD (1st AD): fad@fad.sampada.test
-- EDITOR: editor@editor.sampada.test
-- DOP: dop@dop.sampada.test
-- CAMERA: camera@camera.sampada.test
-- DIT: dit@dit.sampada.test
-- LINE_PRODUCER: lineproducer@lineproducer.sampada.test
-- CREW_MEMBER: crewmember@crewmember.sampada.test
--
-- Password for all users: TestPass123!
-- ===================================

-- Create a sample production owned by the OWNER user
INSERT INTO public.productions (id, name, slug, logline, status, created_by, created_at, updated_at)
SELECT
  gen_random_uuid(),
  'Test Production Alpha',
  'test-production-alpha',
  'A test production for role verification',
  'ACTIVE',
  (SELECT id FROM auth.users WHERE email = 'owner@owner.sampada.test' LIMIT 1),
  NOW(),
  NOW()
WHERE EXISTS (SELECT 1 FROM auth.users WHERE email = 'owner@owner.sampada.test')
ON CONFLICT (slug) DO NOTHING;

-- Get the production IDs
-- Test Production Alpha ID
DO $$
DECLARE
  alpha_prod_id uuid;
  owner_id uuid;
BEGIN
  -- Get the production id and owner id
  SELECT id INTO alpha_prod_id FROM public.productions WHERE slug = 'test-production-alpha';
  SELECT id INTO owner_id FROM auth.users WHERE email = 'owner@owner.sampada.test';

  -- Only proceed if both exist
  IF alpha_prod_id IS NOT NULL AND owner_id IS NOT NULL THEN
    -- OWNER membership in Test Production Alpha (the production creator)
    INSERT INTO public.production_members (production_id, user_id, role, created_by, created_at, updated_at)
    VALUES (alpha_prod_id, owner_id, 'OWNER', owner_id, NOW(), NOW())
    ON CONFLICT (production_id, user_id) DO NOTHING;

    -- PRODUCER membership
    INSERT INTO public.production_members (production_id, user_id, role, created_by, created_at, updated_at)
    SELECT alpha_prod_id, id, 'PRODUCER', owner_id, NOW(), NOW()
    FROM auth.users WHERE email = 'producer@producer.sampada.test'
    ON CONFLICT (production_id, user_id) DO NOTHING;

    -- DIRECTOR membership
    INSERT INTO public.production_members (production_id, user_id, role, created_by, created_at, updated_at)
    SELECT alpha_prod_id, id, 'DIRECTOR', owner_id, NOW(), NOW()
    FROM auth.users WHERE email = 'director@director.sampada.test'
    ON CONFLICT (production_id, user_id) DO NOTHING;

    -- FIRST_ASSISTANT_DIRECTOR membership
    INSERT INTO public.production_members (production_id, user_id, role, created_by, created_at, updated_at)
    SELECT alpha_prod_id, id, 'FIRST_ASSISTANT_DIRECTOR', owner_id, NOW(), NOW()
    FROM auth.users WHERE email = 'fad@fad.sampada.test'
    ON CONFLICT (production_id, user_id) DO NOTHING;

    -- EDITOR membership
    INSERT INTO public.production_members (production_id, user_id, role, created_by, created_at, updated_at)
    SELECT alpha_prod_id, id, 'EDITOR', owner_id, NOW(), NOW()
    FROM auth.users WHERE email = 'editor@editor.sampada.test'
    ON CONFLICT (production_id, user_id) DO NOTHING;

    -- DOP membership
    INSERT INTO public.production_members (production_id, user_id, role, created_by, created_at, updated_at)
    SELECT alpha_prod_id, id, 'DOP', owner_id, NOW(), NOW()
    FROM auth.users WHERE email = 'dop@dop.sampada.test'
    ON CONFLICT (production_id, user_id) DO NOTHING;

    -- CAMERA membership
    INSERT INTO public.production_members (production_id, user_id, role, created_by, created_at, updated_at)
    SELECT alpha_prod_id, id, 'CAMERA', owner_id, NOW(), NOW()
    FROM auth.users WHERE email = 'camera@camera.sampada.test'
    ON CONFLICT (production_id, user_id) DO NOTHING;

    -- DIT membership
    INSERT INTO public.production_members (production_id, user_id, role, created_by, created_at, updated_at)
    SELECT alpha_prod_id, id, 'DIT', owner_id, NOW(), NOW()
    FROM auth.users WHERE email = 'dit@dit.sampada.test'
    ON CONFLICT (production_id, user_id) DO NOTHING;

    -- LINE_PRODUCER membership
    INSERT INTO public.production_members (production_id, user_id, role, created_by, created_at, updated_at)
    SELECT alpha_prod_id, id, 'LINE_PRODUCER', owner_id, NOW(), NOW()
    FROM auth.users WHERE email = 'lineproducer@lineproducer.sampada.test'
    ON CONFLICT (production_id, user_id) DO NOTHING;

    -- CREW_MEMBER membership
    INSERT INTO public.production_members (production_id, user_id, role, created_by, created_at, updated_at)
    SELECT alpha_prod_id, id, 'CREW_MEMBER', owner_id, NOW(), NOW()
    FROM auth.users WHERE email = 'crewmember@crewmember.sampada.test'
    ON CONFLICT (production_id, user_id) DO NOTHING;
  END IF;
END $$;

-- Create second production (Test Production Beta)
INSERT INTO public.productions (id, name, slug, logline, status, created_by, created_at, updated_at)
SELECT
  gen_random_uuid(),
  'Test Production Beta',
  'test-production-beta',
  'Another test production for isolation tests',
  'ACTIVE',
  (SELECT id FROM auth.users WHERE email = 'owner@owner.sampada.test' LIMIT 1),
  NOW(),
  NOW()
WHERE EXISTS (SELECT 1 FROM auth.users WHERE email = 'owner@owner.sampada.test')
ON CONFLICT (slug) DO NOTHING;

-- OWNER membership in Test Production Beta
DO $$
DECLARE
  beta_prod_id uuid;
  owner_id uuid;
BEGIN
  SELECT id INTO beta_prod_id FROM public.productions WHERE slug = 'test-production-beta';
  SELECT id INTO owner_id FROM auth.users WHERE email = 'owner@owner.sampada.test';

  IF beta_prod_id IS NOT NULL AND owner_id IS NOT NULL THEN
    INSERT INTO public.production_members (production_id, user_id, role, created_by, created_at, updated_at)
    VALUES (beta_prod_id, owner_id, 'OWNER', owner_id, NOW(), NOW())
    ON CONFLICT (production_id, user_id) DO NOTHING;
  END IF;
END $$;

-- ========================================
-- TEST USER CREDENTIALS SUMMARY
-- ========================================
--
-- PASSWORD for all users: TestPass123!
--
-- OWNER: owner@owner.sampada.test
-- PRODUCER: producer@producer.sampada.test
-- DIRECTOR: director@director.sampada.test
-- FAD (1st AD): fad@fad.sampada.test
-- EDITOR: editor@editor.sampada.test
-- DOP: dop@dop.sampada.test
-- CAMERA: camera@camera.sampada.test
-- DIT: dit@dit.sampada.test
-- LINE_PRODUCER: lineproducer@lineproducer.sampada.test
-- CREW_MEMBER: crewmember@crewmember.sampada.test
--
-- Two test productions exist:
-- 1. Test Production Alpha (slug: test-production-alpha)
-- 2. Test Production Beta (slug: test-production-beta)
--
-- IMPORTANT: Create users in Supabase Auth Dashboard BEFORE running this seed!