-- =====================================================================================================================
-- Forma: V2 reference data (release R1)
--
-- Muscles and equipment used to describe and filter exercises (EXER-01, EXER-02). Codes are stable values used by the
-- API, the device database and the client translation files; labels are kept here for server-rendered output (CSV
-- export, admin tools) and as the source from which client translation keys are checked in CI.
-- New codes are added by later migrations; codes are never renamed or removed while referenced.
-- =====================================================================================================================

INSERT INTO muscle (code, body_region, display_order, label_en, label_es) VALUES
    ('chest',       'upper_body', 10,  'Chest',        'Pecho'),
    ('shoulders',   'upper_body', 20,  'Shoulders',    'Hombros'),
    ('biceps',      'upper_body', 30,  'Biceps',       'Bíceps'),
    ('triceps',     'upper_body', 40,  'Triceps',      'Tríceps'),
    ('forearms',    'upper_body', 50,  'Forearms',     'Antebrazos'),
    ('lats',        'upper_body', 60,  'Lats',         'Dorsales'),
    ('middle_back', 'upper_body', 70,  'Middle back',  'Espalda media'),
    ('traps',       'upper_body', 80,  'Traps',        'Trapecios'),
    ('neck',        'upper_body', 90,  'Neck',         'Cuello'),
    ('abdominals',  'core',       100, 'Abdominals',   'Abdominales'),
    ('obliques',    'core',       110, 'Obliques',     'Oblicuos'),
    ('lower_back',  'core',       120, 'Lower back',   'Zona lumbar'),
    ('glutes',      'lower_body', 130, 'Glutes',       'Glúteos'),
    ('hip_flexors', 'lower_body', 140, 'Hip flexors',  'Flexores de cadera'),
    ('quadriceps',  'lower_body', 150, 'Quadriceps',   'Cuádriceps'),
    ('hamstrings',  'lower_body', 160, 'Hamstrings',   'Isquiotibiales'),
    ('adductors',   'lower_body', 170, 'Adductors',    'Aductores'),
    ('abductors',   'lower_body', 180, 'Abductors',    'Abductores'),
    ('calves',      'lower_body', 190, 'Calves',       'Pantorrillas'),
    ('full_body',   'full_body',  200, 'Full body',    'Cuerpo completo');

INSERT INTO equipment (code, display_order, label_en, label_es) VALUES
    ('barbell',         10,  'Barbell',          'Barra'),
    ('dumbbell',        20,  'Dumbbell',         'Mancuerna'),
    ('kettlebell',      30,  'Kettlebell',       'Pesa rusa'),
    ('cable',           40,  'Cable',            'Polea'),
    ('machine',         50,  'Machine',          'Máquina'),
    ('smith_machine',   60,  'Smith machine',    'Máquina Smith'),
    ('ez_bar',          70,  'EZ bar',           'Barra Z'),
    ('trap_bar',        80,  'Trap bar',         'Barra hexagonal'),
    ('plate',           90,  'Weight plate',     'Disco'),
    ('bench',           100, 'Bench',            'Banco'),
    ('pull_up_bar',     110, 'Pull-up bar',      'Barra de dominadas'),
    ('dip_station',     120, 'Dip station',      'Paralelas'),
    ('resistance_band', 130, 'Resistance band',  'Banda elástica'),
    ('medicine_ball',   140, 'Medicine ball',    'Balón medicinal'),
    ('exercise_ball',   150, 'Exercise ball',    'Fitball'),
    ('suspension',      160, 'Suspension trainer', 'Entrenador de suspensión'),
    ('cardio_machine',  170, 'Cardio machine',   'Máquina de cardio'),
    ('bodyweight',      180, 'Bodyweight only',  'Solo peso corporal'),
    ('other',           190, 'Other',            'Otro');
