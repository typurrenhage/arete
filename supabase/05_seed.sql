-- Six placeholder profiles. Their uuids are not tied to auth.users, so they can't sign in.
-- They exist purely as deck content. weekly_match_count is fixed; real users right-swiping
-- them will create one-sided pending likes that never resolve to a match (acceptable for MVP).
insert into public.profiles (id, name, bio, intent, intent_category, tags, weekly_match_count, is_active) values
  ('11111111-1111-1111-1111-111111111111', 'Sam',
   'Indie hacker, 3 profitable products. Currently working on an AI writing tool. Distribution matters more than product 90% of the time.',
   'Want to trade notes weekly with another operator', 'accountability',
   ARRAY['AI', 'Marketing', 'Writing', 'Startups', 'Productivity'], 0, true),

  ('22222222-2222-2222-2222-222222222222', 'Riley',
   'VC-backed founder, first company failed, second getting traction. Philosophy major who somehow ended up in tech.',
   'Brainstorming partner for a new category in B2B SaaS', 'brainstorm',
   ARRAY['Philosophy', 'Startups', 'Leadership', 'Mindset', 'Investing'], 0, true),

  ('33333333-3333-3333-3333-333333333333', 'Morgan',
   'Growth lead at a unicorn, thinking about going independent. Obsessed with retention mechanics and community-led growth.',
   'Just want interesting conversations with interesting people', 'justChat',
   ARRAY['Marketing', 'Startups', 'Meditation', 'Psychology', 'Leadership'], 0, true),

  ('44444444-4444-4444-4444-444444444444', 'Casey',
   '10 years in product, now advising early-stage startups. Looking for ambitious peers to trade notes and push each other.',
   'Ambitious peers to push each other', 'friends',
   ARRAY['Startups', 'Leadership', 'Productivity', 'Design', 'Mindset'], 0, true),

  ('55555555-5555-5555-5555-555555555555', 'Drew',
   'Full-stack engineer, previously CTO at an acquired startup. Now consulting and building small tools. Into Web3 infrastructure.',
   'Looking for a product-minded cofounder for a Web3 idea', 'cofounder',
   ARRAY['Web3', 'AI', 'Startups', 'Investing', 'Creativity'], 0, true),

  ('66666666-6666-6666-6666-666666666666', 'Taylor',
   'Researcher turned entrepreneur. Working on biotech + AI intersection. Think often about how incentive structures shape behavior.',
   'Collaborate on research or early-stage science startups', 'collaboration',
   ARRAY['AI', 'Writing', 'Philosophy', 'Psychology', 'Investing'], 0, true);
