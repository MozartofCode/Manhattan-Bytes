/** Phrases people type → neighborhoods as written in the data. */
export const HOOD_ALIASES: Record<string, string[]> = {
  'lower east side': ['Lower East Side', 'Two Bridges'], 'les': ['Lower East Side', 'Two Bridges'],
  'two bridges': ['Two Bridges'],
  'east village': ['East Village'], 'ev': ['East Village'], 'alphabet city': ['East Village'],
  'west village': ['West Village'], 'greenwich village': ['Greenwich Village', 'West Village'],
  'the village': ['Greenwich Village', 'West Village'],
  'chinatown': ['Chinatown', 'Two Bridges'], 'soho': ['SoHo'], 'noho': ['NoHo'],
  'nolita': ['Nolita'], 'little italy': ['Nolita'],
  'tribeca': ['Tribeca'], 'fidi': ['Financial District'], 'financial district': ['Financial District'], 'wall street': ['Financial District'],
  'flatiron': ['Flatiron', 'NoMad'], 'gramercy': ['Gramercy'], 'murray hill': ['Gramercy', 'Midtown'], 'union square': ['Gramercy', 'Flatiron'], 'nomad': ['NoMad', 'Flatiron'],
  'chelsea': ['Chelsea'], 'meatpacking': ['Chelsea', 'West Village'],
  'koreatown': ['Koreatown'], 'k-town': ['Koreatown'], 'ktown': ['Koreatown'],
  'midtown': ['Midtown', 'Koreatown', "Hell's Kitchen"], 'times square': ['Midtown', "Hell's Kitchen"], 'theater district': ['Midtown', "Hell's Kitchen"],
  "hell's kitchen": ["Hell's Kitchen"], 'hells kitchen': ["Hell's Kitchen"],
  'upper west side': ['Upper West Side', 'Morningside Heights'], 'uws': ['Upper West Side', 'Morningside Heights'], 'lincoln center': ['Upper West Side'],
  'morningside heights': ['Morningside Heights'], 'columbia': ['Morningside Heights'],
  'upper east side': ['Upper East Side'], 'ues': ['Upper East Side'],
  'east harlem': ['East Harlem'], 'harlem': ['Harlem', 'East Harlem'],
  'washington heights': ['Washington Heights'], 'the heights': ['Washington Heights'], 'inwood': ['Washington Heights'], 'hamilton heights': ['Harlem', 'Washington Heights'],
  'downtown': ['Lower East Side', 'Two Bridges', 'East Village', 'West Village', 'Greenwich Village', 'Chinatown', 'SoHo', 'NoHo', 'Nolita', 'Tribeca', 'Financial District'],
  'uptown': ['Upper West Side', 'Upper East Side', 'Morningside Heights', 'East Harlem', 'Harlem', 'Washington Heights'],
};

/** Display name when several data neighborhoods share an alias. */
export const HOOD_LABELS: Record<string, string> = {
  les: 'Lower East Side', ev: 'East Village', uws: 'Upper West Side', ues: 'Upper East Side', fidi: 'Financial District',
  ktown: 'Koreatown', 'k-town': 'Koreatown', 'hells kitchen': "Hell's Kitchen", 'the village': 'The Village', 'the heights': 'Washington Heights',
  soho: 'SoHo', noho: 'NoHo', nomad: 'NoMad',
};
