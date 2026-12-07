// Common medicines and supplements, by generic name and by US brand name, used to warn when a
// typed name doesn't match any of them. It ships inside the app so names never leave the device.
// It can't be complete, so an unknown name gets a warning, never a refusal.

const GENERIC = `
Acetaminophen, Ibuprofen, Naproxen, Aspirin, Diclofenac, Meloxicam, Celecoxib, Ketorolac,
Indomethacin, Tramadol, Oxycodone, Hydrocodone, Morphine, Codeine, Buprenorphine, Methadone,
Naloxone, Naltrexone, Fentanyl, Tapentadol, Hydromorphone, Gabapentin, Pregabalin,
Cyclobenzaprine, Methocarbamol, Tizanidine, Baclofen, Carisoprodol,
Sertraline, Fluoxetine, Paroxetine, Citalopram, Escitalopram, Fluvoxamine, Venlafaxine,
Desvenlafaxine, Duloxetine, Levomilnacipran, Bupropion, Mirtazapine, Trazodone, Nefazodone,
Vortioxetine, Vilazodone, Amitriptyline, Nortriptyline, Imipramine, Doxepin, Clomipramine,
Desipramine, Phenelzine, Tranylcypromine, Selegiline,
Prazosin, Doxazosin, Terazosin, Clonidine, Guanfacine, Propranolol,
Quetiapine, Olanzapine, Risperidone, Aripiprazole, Brexpiprazole, Cariprazine, Ziprasidone,
Lurasidone, Paliperidone, Haloperidol, Clozapine, Lumateperone,
Lithium, Lamotrigine, Valproate, Divalproex, Valproic Acid, Carbamazepine, Oxcarbazepine,
Topiramate, Levetiracetam, Zonisamide, Phenytoin, Lacosamide,
Alprazolam, Lorazepam, Clonazepam, Diazepam, Temazepam, Chlordiazepoxide, Buspirone, Hydroxyzine,
Zolpidem, Eszopiclone, Zaleplon, Suvorexant, Lemborexant, Ramelteon, Melatonin, Diphenhydramine,
Doxylamine, Methylphenidate, Dexmethylphenidate, Amphetamine, Dextroamphetamine,
Lisdexamfetamine, Atomoxetine, Viloxazine, Modafinil, Armodafinil, Ketamine, Esketamine,
Lisinopril, Enalapril, Ramipril, Benazepril, Quinapril, Losartan, Valsartan, Irbesartan,
Olmesartan, Telmisartan, Candesartan, Amlodipine, Nifedipine, Diltiazem, Verapamil, Metoprolol,
Atenolol, Carvedilol, Bisoprolol, Nebivolol, Labetalol, Nadolol, Hydrochlorothiazide,
Chlorthalidone, Furosemide, Bumetanide, Torsemide, Spironolactone, Eplerenone, Triamterene,
Hydralazine, Isosorbide, Nitroglycerin, Sacubitril, Digoxin, Amiodarone, Apixaban, Rivaroxaban,
Dabigatran, Warfarin, Clopidogrel, Ticagrelor, Prasugrel,
Atorvastatin, Simvastatin, Rosuvastatin, Pravastatin, Lovastatin, Pitavastatin, Ezetimibe,
Fenofibrate, Gemfibrozil, Icosapent Ethyl, Niacin,
Metformin, Glipizide, Glimepiride, Glyburide, Pioglitazone, Sitagliptin, Linagliptin,
Saxagliptin, Alogliptin, Empagliflozin, Dapagliflozin, Canagliflozin, Semaglutide, Liraglutide,
Dulaglutide, Tirzepatide, Exenatide, Insulin, Insulin Glargine, Insulin Lispro, Insulin Aspart,
Insulin Detemir, Insulin Degludec, Levothyroxine, Liothyronine, Methimazole,
Prednisone, Prednisolone, Methylprednisolone, Dexamethasone, Hydrocortisone, Budesonide,
Fluticasone, Mometasone, Beclomethasone, Triamcinolone,
Albuterol, Levalbuterol, Salmeterol, Formoterol, Tiotropium, Ipratropium, Montelukast,
Cetirizine, Levocetirizine, Loratadine, Desloratadine, Fexofenadine, Chlorpheniramine,
Pseudoephedrine, Phenylephrine, Guaifenesin, Dextromethorphan, Benzonatate,
Omeprazole, Esomeprazole, Lansoprazole, Pantoprazole, Rabeprazole, Famotidine, Ranitidine,
Sucralfate, Ondansetron, Promethazine, Metoclopramide, Prochlorperazine, Meclizine, Loperamide,
Bisacodyl, Docusate, Senna, Sennosides, Polyethylene Glycol, Lactulose, Simethicone,
Dicyclomine, Mesalamine, Bismuth Subsalicylate, Calcium Carbonate,
Amoxicillin, Amoxicillin Clavulanate, Azithromycin, Clarithromycin, Doxycycline, Minocycline,
Cephalexin, Cefdinir, Cefuroxime, Ceftriaxone, Ciprofloxacin, Levofloxacin, Moxifloxacin,
Nitrofurantoin, Sulfamethoxazole, Trimethoprim, Metronidazole, Clindamycin, Penicillin,
Vancomycin, Linezolid, Rifampin, Isoniazid, Fluconazole, Terbinafine, Nystatin, Clotrimazole,
Ketoconazole, Acyclovir, Valacyclovir, Famciclovir, Oseltamivir,
Hydroxychloroquine, Methotrexate, Sulfasalazine, Leflunomide, Adalimumab, Etanercept,
Allopurinol, Febuxostat, Colchicine, Probenecid, Alendronate, Risedronate, Ibandronate,
Raloxifene, Calcitriol, Estradiol, Progesterone, Medroxyprogesterone, Norethindrone,
Levonorgestrel, Ethinyl Estradiol, Drospirenone, Testosterone, Finasteride, Dutasteride,
Tamsulosin, Alfuzosin, Silodosin, Oxybutynin, Tolterodine, Solifenacin, Mirabegron, Sildenafil,
Tadalafil, Vardenafil, Sumatriptan, Rizatriptan, Zolmitriptan, Eletriptan, Naratriptan,
Ubrogepant, Rimegepant, Donepezil, Memantine, Rivastigmine, Galantamine, Carbidopa, Levodopa,
Pramipexole, Ropinirole, Amantadine, Benztropine, Varenicline, Nicotine, Disulfiram,
Acamprosate, Tamoxifen, Anastrozole, Letrozole, Epinephrine, Glucagon,
Ferrous Sulfate, Iron, Folic Acid, Cyanocobalamin, Vitamin B12, Vitamin B6, Vitamin B Complex,
Vitamin C, Vitamin D, Vitamin D3, Vitamin E, Multivitamin, Prenatal Vitamin, Calcium,
Magnesium, Magnesium Oxide, Magnesium Glycinate, Magnesium Citrate, Zinc, Potassium,
Potassium Chloride, Fish Oil, Omega-3, Biotin, Probiotic, Ashwagandha, Turmeric, Glucosamine,
CoQ10, Coenzyme Q10, L-Theanine, St. John's Wort, Valerian, CBD, Electrolytes
`;

const BRAND = `
Tylenol, Advil, Motrin, Aleve, Excedrin, Bayer, Zoloft, Prozac, Paxil, Celexa, Lexapro, Luvox,
Effexor, Pristiq, Cymbalta, Fetzima, Wellbutrin, Zyban, Remeron, Desyrel, Trintellix, Viibryd,
Elavil, Pamelor, Minipress, Catapres, Kapvay, Intuniv, Inderal, Seroquel, Zyprexa, Risperdal,
Abilify, Rexulti, Vraylar, Geodon, Latuda, Invega, Haldol, Clozaril, Caplyta, Lamictal,
Depakote, Tegretol, Trileptal, Topamax, Keppra, Dilantin, Neurontin, Lyrica, Xanax, Ativan,
Klonopin, Valium, Restoril, Buspar, Vistaril, Atarax, Ambien, Lunesta, Sonata, Belsomra,
Dayvigo, Rozerem, Benadryl, Unisom, Ritalin, Concerta, Focalin, Adderall, Vyvanse, Strattera,
Provigil, Nuvigil, Qelbree, Spravato, Zestril, Prinivil, Vasotec, Altace, Cozaar, Diovan,
Benicar, Micardis, Norvasc, Cardizem, Lopressor, Toprol, Tenormin, Coreg, Lasix, Aldactone,
Eliquis, Xarelto, Pradaxa, Coumadin, Jantoven, Plavix, Brilinta, Lipitor, Zocor, Crestor,
Pravachol, Zetia, Tricor, Lovaza, Vascepa, Glucophage, Glucotrol, Amaryl, Actos, Januvia,
Tradjenta, Jardiance, Farxiga, Invokana, Ozempic, Wegovy, Rybelsus, Victoza, Saxenda,
Trulicity, Mounjaro, Zepbound, Lantus, Basaglar, Humalog, Novolog, Levemir, Tresiba, Synthroid,
Levoxyl, Unithroid, Cytomel, Deltasone, Medrol, Flonase, Nasonex, Symbicort, Advair, Breo,
Spiriva, Ventolin, ProAir, Singulair, Zyrtec, Xyzal, Claritin, Clarinex, Allegra, Sudafed,
Mucinex, Robitussin, Delsym, Tessalon, Prilosec, Nexium, Prevacid, Protonix, Aciphex, Pepcid,
Zantac, Carafate, Zofran, Phenergan, Reglan, Compazine, Dramamine, Antivert, Imodium, Dulcolax,
Colace, Senokot, MiraLAX, Gas-X, Bentyl, Lialda, Amoxil, Augmentin, Zithromax, Z-Pak, Biaxin,
Vibramycin, Keflex, Omnicef, Cipro, Levaquin, Macrobid, Bactrim, Flagyl, Cleocin, Diflucan,
Lamisil, Zovirax, Valtrex, Tamiflu, Plaquenil, Humira, Enbrel, Zyloprim, Uloric, Colcrys,
Fosamax, Evista, Premarin, Provera, Depo-Provera, Proscar, Avodart, Flomax, Ditropan, Detrol,
Vesicare, Myrbetriq, Viagra, Cialis, Levitra, Imitrex, Maxalt, Zomig, Relpax, Ubrelvy, Nurtec,
Aricept, Namenda, Exelon, Sinemet, Mirapex, Requip, Cogentin, Chantix, Nicorette, NicoDerm,
Antabuse, Campral, Vivitrol, Suboxone, Subutex, Narcan, Ultram, Percocet, OxyContin, Vicodin,
Norco, Flexeril, Robaxin, Zanaflex, Mobic, Celebrex, Voltaren, Toradol, EpiPen, Pepto-Bismol,
Tums, Rolaids, ZzzQuil, NyQuil, DayQuil, Midol
`;

const split = (list: string) =>
  list
    .split(",")
    .map((name) => name.trim())
    .filter(Boolean);

/** Every known name, as it should be shown (for "Did you mean …?"). */
export const KNOWN_MEDICINES: readonly string[] = [...split(GENERIC), ...split(BRAND)];
