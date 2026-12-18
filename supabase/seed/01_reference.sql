-- 32 counties of the island of Ireland + starter badges.
insert into public.counties (code, name, province, jurisdiction) values
  ('carlow','Carlow','Leinster','IE'), ('dublin','Dublin','Leinster','IE'),
  ('kildare','Kildare','Leinster','IE'), ('kilkenny','Kilkenny','Leinster','IE'),
  ('laois','Laois','Leinster','IE'), ('longford','Longford','Leinster','IE'),
  ('louth','Louth','Leinster','IE'), ('meath','Meath','Leinster','IE'),
  ('offaly','Offaly','Leinster','IE'), ('westmeath','Westmeath','Leinster','IE'),
  ('wexford','Wexford','Leinster','IE'), ('wicklow','Wicklow','Leinster','IE'),
  ('clare','Clare','Munster','IE'), ('cork','Cork','Munster','IE'),
  ('kerry','Kerry','Munster','IE'), ('limerick','Limerick','Munster','IE'),
  ('tipperary','Tipperary','Munster','IE'), ('waterford','Waterford','Munster','IE'),
  ('galway','Galway','Connacht','IE'), ('leitrim','Leitrim','Connacht','IE'),
  ('mayo','Mayo','Connacht','IE'), ('roscommon','Roscommon','Connacht','IE'),
  ('sligo','Sligo','Connacht','IE'),
  ('cavan','Cavan','Ulster','IE'), ('donegal','Donegal','Ulster','IE'),
  ('monaghan','Monaghan','Ulster','IE'),
  ('antrim','Antrim','Ulster','NI'), ('armagh','Armagh','Ulster','NI'),
  ('down','Down','Ulster','NI'), ('fermanagh','Fermanagh','Ulster','NI'),
  ('derry','Derry/Londonderry','Ulster','NI'), ('tyrone','Tyrone','Ulster','NI')
on conflict (code) do nothing;

insert into public.badges (code, name, description, tier, rule_kind, rule_category, threshold) values
  ('first_steps',      'First Steps',      'Complete your first check-in',      'bronze',   'total_places',    null,        1),
  ('explorer_10',      'Explorer',         'Visit 10 places',                   'silver',   'total_places',    null,        10),
  ('explorer_25',      'Seasoned Explorer','Visit 25 places',                   'gold',     'total_places',    null,        25),
  ('beach_hunter',     'Beach Hunter',     'Visit 5 coastal places',            'silver',   'category_places', 'coast',     5),
  ('castle_collector', 'Castle Collector', 'Visit 10 historic places',          'gold',     'category_places', 'history',   10),
  ('nature_lover',     'Nature Lover',     'Visit 10 nature spots',             'silver',   'category_places', 'nature',    10),
  ('culture_vulture',  'Culture Vulture',  'Visit 5 museums, galleries or art', 'silver',   'category_places', 'culture',   5),
  ('five_counties',    'Five Counties',    'Check in in 5 different counties',  'silver',   'counties',        null,        5),
  ('half_the_map',     'Half the Map',     'Check in in 16 counties',           'platinum', 'counties',        null,        16),
  ('county_master',    'County Master',    'Check in in all 32 counties',       'diamond',  'counties',        null,        32)
on conflict (code) do nothing;
