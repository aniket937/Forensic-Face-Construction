"""Single source of truth for all 55 forensic face descriptions."""

FOLDER_DESCRIPTIONS = {
    # -------------------------------------------------------------------------
    # FOLDER B (Female face variations, 9 images: B1 - B9)
    # -------------------------------------------------------------------------
    "B1": {
        "title": "Clean-shaven Female with Medium Wavy Hair",
        "canonical": "Adult female with medium-length thick wavy dark hair covering the ears, completely clean-shaven with a defined square jawline, thick straight eyebrows, and a neutral expression.",
        "aliases": [
            "A front-facing female with medium wavy hair and thick straight eyebrows.",
            "Woman with wavy dark hair covering ears and defined square jaw.",
            "Medium wavy hair female with clean face and neutral look."
        ],
        "keywords": ["female", "medium wavy hair", "thick hair", "ear covering", "clean shaven", "no facial hair", "square jawline", "thick eyebrows", "straight eyebrows", "neutral"],
        "traits": {"gender": "Female", "hairLength": "Medium", "hairStyle": "Wavy with side volume", "facialHair": "None", "eyebrows": "Thick straight", "jawline": "Square", "chin": "Rounded", "expression": "Neutral"}
    },
    "B2": {
        "title": "Female with Wavy Hair and Gently Arched Brows",
        "canonical": "Female with medium-length wavy dark hair, completely clean-shaven with softer jaw features, gently arched eyebrows, subtle thin lips, and a mild composed expression.",
        "aliases": [
            "Woman with wavy dark hair, softly arched eyebrows, and thin lips.",
            "Female with soft jawline, medium wavy hair, and mild expression.",
            "Clean-shaven woman with gently arched eyebrows and subtle smile."
        ],
        "keywords": ["female", "medium wavy hair", "clean shaven", "arched eyebrows", "thin eyebrows", "soft jawline", "thin lips", "rounded chin", "mild expression"],
        "traits": {"gender": "Female", "hairLength": "Medium", "hairStyle": "Wavy", "facialHair": "None", "eyebrows": "Gently arched", "jawline": "Soft", "chin": "Rounded", "expression": "Mild"}
    },
    "B3": {
        "title": "Female Base with Full Dark Beard and Connected Mustache",
        "canonical": "Individual with medium dark wavy hair, a prominent full dark beard covering the cheeks and jaw, connected to a thick mustache, with heavy eyebrows and intense hooded eyes.",
        "aliases": [
            "Face with medium wavy hair, thick dark beard, and heavy connected mustache.",
            "Full beard variant with wavy hair and hooded eyes.",
            "Heavily bearded face with full jaw coverage and dense mustache."
        ],
        "keywords": ["female", "full beard", "connected mustache", "thick facial hair", "jawline beard", "chin beard", "hooded eyes", "heavy eyebrows", "broad jaw"],
        "traits": {"gender": "Female", "hairLength": "Medium", "hairStyle": "Wavy", "facialHair": "Full dense beard and mustache", "eyebrows": "Heavy dark", "jawline": "Broad bearded", "chin": "Bearded", "expression": "Intense"}
    },
    "B4": {
        "title": "Female Base with Quiff Fade and Chevron Mustache",
        "canonical": "Individual with high-volume brushed-up quiff hair and faded sides, sporting a prominent thick chevron mustache with a completely clean-shaven chin and chiselled jaw.",
        "aliases": [
            "Face with high pompadour quiff hair, tapered sides, and thick chevron mustache.",
            "Short fade with brushed-up hair and prominent dark mustache.",
            "Quiff hairstyle with clean-shaven chin and thick mustache."
        ],
        "keywords": ["female", "quiff hair", "pompadour", "fade haircut", "brushed up hair", "chevron mustache", "thick mustache", "clean chin", "sharp jawline"],
        "traits": {"gender": "Female", "hairLength": "Short", "hairStyle": "Textured quiff pompadour", "facialHair": "Thick chevron mustache", "eyebrows": "Dark sharp", "jawline": "Chiseled clean", "chin": "Clean", "expression": "Alert"}
    },
    "B5": {
        "title": "Clean-shaven Female with Sharp Almond Eyes and Cleft Chin",
        "canonical": "Clean-shaven female with thick wavy dark hair, sharp almond-shaped eyes, well-defined straight eyebrows, and an angular jaw with subtle chin cleft shading.",
        "aliases": [
            "Female with sharp almond eyes, thick wavy hair, and cleft chin.",
            "Clean-shaven woman with defined angular jaw and straight eyebrows.",
            "Woman with wavy dark hair, focused almond eyes, and chin cleft."
        ],
        "keywords": ["female", "clean shaven", "wavy hair", "almond eyes", "sharp eyes", "cleft chin", "angular jaw", "straight eyebrows", "defined lips"],
        "traits": {"gender": "Female", "hairLength": "Medium", "hairStyle": "Thick wavy", "facialHair": "None", "eyebrows": "Straight defined", "jawline": "Angular", "chin": "Cleft", "expression": "Focused"}
    },
    "B6": {
        "title": "Female Base with Heavy Goatee and Arched Brows",
        "canonical": "Individual with cropped wavy hair, a heavy full beard and goatee with dense jawline stubble, sharp arched eyebrows, and a serious, focused gaze.",
        "aliases": [
            "Face with dense goatee, full jaw beard, and sharp arched eyebrows.",
            "Heavy chin beard variant with cropped hair and stern expression.",
            "Individual with dark goatee, jawline beard, and serious gaze."
        ],
        "keywords": ["female", "full beard", "goatee", "heavy stubble", "arched eyebrows", "furrowed brows", "stern expression", "serious gaze", "heavy jaw"],
        "traits": {"gender": "Female", "hairLength": "Short cropped", "hairStyle": "Wavy cropped", "facialHair": "Heavy goatee and jaw beard", "eyebrows": "Sharp arched", "jawline": "Heavy bearded", "chin": "Goatee", "expression": "Serious"}
    },
    "B7": {
        "title": "Female Base with High Pompadour and Trimmed Mustache",
        "canonical": "Individual with voluminous pompadour hair tapered at the sides, a neat trimmed classic mustache, clean-shaven chin, thin lips, and alert eyes.",
        "aliases": [
            "Face with high pompadour, neat trimmed mustache, and clean chin.",
            "Tapered quiff with neat classic mustache and thin lips.",
            "High brushed-up hair with pencil-trimmed mustache."
        ],
        "keywords": ["female", "pompadour", "quiff", "tapered sides", "trimmed mustache", "classic mustache", "clean chin", "thin lips", "alert eyes", "defined jaw"],
        "traits": {"gender": "Female", "hairLength": "Short", "hairStyle": "High pompadour", "facialHair": "Trimmed classic mustache", "eyebrows": "Defined sharp", "jawline": "Defined", "chin": "Clean", "expression": "Alert"}
    },
    "B8": {
        "title": "Female Base with Textured Quiff and Light Pencil Mustache",
        "canonical": "Individual with neat brushed-up top hair and faded temples, calm open almond eyes, soft straight eyebrows, and a light pencil mustache over a smooth jawline.",
        "aliases": [
            "Face with neat quiff, light pencil mustache, and calm open eyes.",
            "Short faded haircut with light mustache and smooth jaw.",
            "Brushed up top hair with subtle mustache line and calm expression."
        ],
        "keywords": ["female", "textured quiff", "short sides", "pencil mustache", "light mustache", "calm eyes", "straight eyebrows", "smooth jaw", "tapered chin"],
        "traits": {"gender": "Female", "hairLength": "Short", "hairStyle": "Brushed up quiff", "facialHair": "Light pencil mustache", "eyebrows": "Soft straight", "jawline": "Smooth", "chin": "Tapered", "expression": "Calm"}
    },
    "B9": {
        "title": "Clean-shaven Female with Full Voluminous Wavy Hair",
        "canonical": "Female with voluminous thick wavy hair extending wide over the sides, clean-shaven with a pronounced square jawline, hooded eyes, and firm straight eyebrows.",
        "aliases": [
            "Woman with wide thick wavy hair, pronounced square jaw, and clean face.",
            "Female with voluminous side hair, hooded eyes, and square jawline.",
            "Clean-shaven female with thick dark wavy hair and firm jaw."
        ],
        "keywords": ["female", "thick wavy hair", "wide hair volume", "side volume", "clean shaven", "pronounced jawline", "square jaw", "hooded eyes", "firm lips"],
        "traits": {"gender": "Female", "hairLength": "Medium", "hairStyle": "Voluminous wavy", "facialHair": "None", "eyebrows": "Firm straight", "jawline": "Pronounced square", "chin": "Square", "expression": "Firm"}
    },

    # -------------------------------------------------------------------------
    # FOLDER K (Female face variations, 10 images: K1 - K10)
    # -------------------------------------------------------------------------
    "K1": {
        "title": "Female with Long Parted Hair and Gentle Smile",
        "canonical": "Young female with long dark hair cascading past both shoulders, parted cleanly in the center, delicate arched eyebrows, and a warm gentle smile showing slight teeth.",
        "aliases": [
            "Female with long dark center-parted hair and a gentle smile showing teeth.",
            "Woman with long hair draped over shoulders, arched eyebrows, and smiling mouth.",
            "Smiling young female with long flowing hair past shoulders."
        ],
        "keywords": ["female", "long dark hair", "shoulder length hair", "center parting", "smiling", "visible teeth", "arched eyebrows", "high cheekbones", "gentle expression"],
        "traits": {"gender": "Female", "hairLength": "Long", "hairStyle": "Center parted flowing past shoulders", "facialHair": "None", "eyebrows": "Delicate arched", "jawline": "Oval", "chin": "Rounded", "expression": "Smiling with teeth"}
    },
    "K2": {
        "title": "Female with Long Flowing Hair and Soft Smile",
        "canonical": "Female with long flowing dark hair falling over the shoulders, finely shaped arched eyebrows, fuller lips with a subtle soft smile, and an oval face.",
        "aliases": [
            "Woman with long flowing dark hair and soft smiling expression.",
            "Female with long hair over shoulders, arched brows, and subtle smile.",
            "Long haired female with fuller lips and soft expression."
        ],
        "keywords": ["female", "long flowing hair", "shoulder length", "arched eyebrows", "fuller lips", "soft smile", "oval face", "smooth chin"],
        "traits": {"gender": "Female", "hairLength": "Long", "hairStyle": "Long flowing past shoulders", "facialHair": "None", "eyebrows": "Finely arched", "jawline": "Oval", "chin": "Smooth rounded", "expression": "Soft smile"}
    },
    "K3": {
        "title": "Female with Long Shoulder-Length Hair and Composed Expression",
        "canonical": "Female with long straight dark hair draped over shoulders, defined medium-thick eyebrows, delicate nose bridge, and composed neutral closed lips.",
        "aliases": [
            "Woman with long straight dark hair, defined eyebrows, and composed neutral lips.",
            "Female with shoulder-length straight hair and calm neutral expression.",
            "Long-haired woman with defined eyebrows and closed mouth."
        ],
        "keywords": ["female", "long straight hair", "shoulder length", "defined eyebrows", "composed", "neutral expression", "closed lips", "oval jaw"],
        "traits": {"gender": "Female", "hairLength": "Long", "hairStyle": "Long straight over shoulders", "facialHair": "None", "eyebrows": "Defined medium", "jawline": "Oval", "chin": "Rounded", "expression": "Composed neutral"}
    },
    "K4": {
        "title": "Female with Long Thick Hair and Prominent Brows",
        "canonical": "Female with long voluminous dark hair framing the face and falling past shoulders, prominent bold eyebrows, alert eyes, and delicate chin contours.",
        "aliases": [
            "Woman with long voluminous hair, bold eyebrows, and alert eyes.",
            "Female with thick shoulder-length dark hair and strong brow line.",
            "Long thick hair female with prominent dark eyebrows and delicate chin."
        ],
        "keywords": ["female", "long voluminous hair", "thick hair", "bold eyebrows", "alert eyes", "delicate chin", "oval face", "neutral"],
        "traits": {"gender": "Female", "hairLength": "Long", "hairStyle": "Voluminous long over shoulders", "facialHair": "None", "eyebrows": "Bold prominent", "jawline": "Oval delicate", "chin": "Delicate", "expression": "Alert"}
    },
    "K5": {
        "title": "Female with Medium Bob Cut and Light Fringe",
        "canonical": "Female with a medium bob haircut resting above the shoulders, light side-swept forehead fringe, defined jawline, and calm neutral closed lips.",
        "aliases": [
            "Woman with medium bob haircut, light forehead bangs, and clean neck.",
            "Female with short-to-medium bob hairstyle and defined jawline.",
            "Bob haircut female with side fringe and calm expression."
        ],
        "keywords": ["female", "bob haircut", "medium hair", "above shoulders", "forehead fringe", "side bangs", "defined jawline", "clean neck", "neutral lips"],
        "traits": {"gender": "Female", "hairLength": "Medium", "hairStyle": "Bob cut above shoulders with fringe", "facialHair": "None", "eyebrows": "Medium arched", "jawline": "Defined clean", "chin": "Rounded", "expression": "Calm neutral"}
    },
    "K6": {
        "title": "Female with Short Cropped Hair and Feathered Bangs",
        "canonical": "Female with short cropped textured hair, feathered bangs over the forehead, pronounced cheekbones, exposed slender neck, and slightly parted lips.",
        "aliases": [
            "Woman with short cropped hair, feathered bangs, and slender neck.",
            "Female with short pixie style haircut and feathered fringe.",
            "Short-haired woman with high cheekbones and exposed neck."
        ],
        "keywords": ["female", "short cropped hair", "pixie cut", "feathered bangs", "high cheekbones", "slender neck", "parted lips", "delicate jaw"],
        "traits": {"gender": "Female", "hairLength": "Short", "hairStyle": "Short cropped with feathered bangs", "facialHair": "None", "eyebrows": "Arched feathered", "jawline": "Slender delicate", "chin": "Pointed rounded", "expression": "Intrigued"}
    },
    "K7": {
        "title": "Female with Long Straight Hair and Classical Symmetry",
        "canonical": "Female with long straight dark hair draped evenly past both shoulders, neat center part, softly arched classical eyebrows, and a serene composed expression.",
        "aliases": [
            "Woman with long neat straight hair, center part, and serene expression.",
            "Female with symmetrical long hair past shoulders and classical eyebrows.",
            "Long straight hair female with center part and calm demeanor."
        ],
        "keywords": ["female", "long straight hair", "center part", "symmetrical hair", "serene expression", "arched eyebrows", "smooth jawline", "closed lips"],
        "traits": {"gender": "Female", "hairLength": "Long", "hairStyle": "Symmetrical straight center part", "facialHair": "None", "eyebrows": "Classical arched", "jawline": "Smooth oval", "chin": "Rounded", "expression": "Serene composed"}
    },
    "K8": {
        "title": "Female with Long Dense Hair and Bold Arched Brows",
        "canonical": "Female with long dense dark hair cascading past the collarbone, strong dark arched eyebrows, soft rounded chin, and a relaxed closed-mouth expression.",
        "aliases": [
            "Woman with long dense dark hair, bold dark eyebrows, and rounded chin.",
            "Female with heavy long hair over shoulders and prominent brow arch.",
            "Dense long-haired female with bold eyebrows and relaxed mouth."
        ],
        "keywords": ["female", "long dense hair", "cascading hair", "bold arched eyebrows", "rounded chin", "relaxed expression", "dark hair"],
        "traits": {"gender": "Female", "hairLength": "Long", "hairStyle": "Dense long cascading", "facialHair": "None", "eyebrows": "Bold dark arched", "jawline": "Soft oval", "chin": "Rounded", "expression": "Relaxed"}
    },
    "K9": {
        "title": "Female with Long Wavy Hair and Refined Nose Bridge",
        "canonical": "Female with long dark wavy hair flowing over both shoulders, refined straight nose bridge, gently arched eyebrows, and a composed thoughtful gaze.",
        "aliases": [
            "Woman with long wavy hair past shoulders and refined nose bridge.",
            "Female with long flowing waves, gentle eyebrows, and thoughtful look.",
            "Long wavy hair female with straight nose and composed expression."
        ],
        "keywords": ["female", "long wavy hair", "flowing waves", "refined nose", "straight nose bridge", "gently arched eyebrows", "thoughtful gaze"],
        "traits": {"gender": "Female", "hairLength": "Long", "hairStyle": "Long wavy flowing over shoulders", "facialHair": "None", "eyebrows": "Gently arched", "jawline": "Oval", "chin": "Rounded", "expression": "Thoughtful"}
    },
    "K10": {
        "title": "Female with Tied-back Updo Hair and Exposed Neckline",
        "canonical": "Female with hair neatly tied back into an updo, completely exposing the slender neck and jawline, clear open forehead, and focused attentive eyes.",
        "aliases": [
            "Woman with hair tied back in an updo, clear forehead, and exposed neck.",
            "Female with hair swept back in a bun or ponytail, showing full neck and jaw.",
            "Updo hair female with exposed neckline and attentive expression."
        ],
        "keywords": ["female", "updo hair", "tied back hair", "bun", "ponytail", "exposed neck", "clear forehead", "focused eyes", "clean jawline"],
        "traits": {"gender": "Female", "hairLength": "Tied back updo", "hairStyle": "Sleek updo pulled back", "facialHair": "None", "eyebrows": "Clean arched", "jawline": "Clean defined", "chin": "Rounded", "expression": "Attentive focused"}
    },

    # -------------------------------------------------------------------------
    # FOLDER P (Female face variations, 9 images: P1 - P9)
    # -------------------------------------------------------------------------
    "P1": {
        "title": "Female with Long Straight Hair and Smooth Chin",
        "canonical": "Female with long straight dark hair falling down both sides of the chest, clear center forehead, smooth rounded chin, and calm neutral closed lips.",
        "aliases": [
            "Woman with long straight dark hair down chest and clear forehead.",
            "Female with long straight hair, smooth chin, and calm neutral lips.",
            "Long straight-haired female with clean facial features and no bangs."
        ],
        "keywords": ["female", "long straight hair", "chest length", "clear forehead", "smooth chin", "calm expression", "neutral lips", "clean shaven"],
        "traits": {"gender": "Female", "hairLength": "Long", "hairStyle": "Long straight down chest", "facialHair": "None", "eyebrows": "Soft straight", "jawline": "Smooth", "chin": "Rounded", "expression": "Calm neutral"}
    },
    "P2": {
        "title": "Female with Long Straight Hair and Fuller Lower Lip",
        "canonical": "Female with long straight dark hair past shoulders, soft fine eyebrows, slightly fuller lower lip, and an elegant smooth jawline.",
        "aliases": [
            "Woman with long straight dark hair, soft eyebrows, and fuller lower lip.",
            "Female with long hair over shoulders and elegant jawline.",
            "Long straight hair female with soft brow line and defined lips."
        ],
        "keywords": ["female", "long straight hair", "shoulder length", "soft eyebrows", "fuller lower lip", "elegant jawline", "smooth chin"],
        "traits": {"gender": "Female", "hairLength": "Long", "hairStyle": "Long straight past shoulders", "facialHair": "None", "eyebrows": "Soft fine", "jawline": "Elegant smooth", "chin": "Rounded", "expression": "Gentle"}
    },
    "P3": {
        "title": "Female Base with Forehead Bangs and Subtle Shadow Contour",
        "canonical": "Individual with long dark hair, wispy forehead bangs, subtle dark shadow contour along the jawline and upper lip, and focused hooded eyes.",
        "aliases": [
            "Face with long hair, wispy forehead bangs, and shaded jawline contour.",
            "Long hair with bangs and subtle shadow line along jaw and lip.",
            "Individual with long dark hair, front bangs, and jawline shading."
        ],
        "keywords": ["female", "long dark hair", "wispy bangs", "forehead bangs", "jaw contour", "shadowed jaw", "hooded eyes", "subtle shadow"],
        "traits": {"gender": "Female", "hairLength": "Long", "hairStyle": "Long with wispy forehead bangs", "facialHair": "Subtle shadow contour", "eyebrows": "Medium straight", "jawline": "Contoured shaded", "chin": "Shaded", "expression": "Focused"}
    },
    "P4": {
        "title": "Female with Textured Pixie Cut and Sharp Jawline",
        "canonical": "Female with a short textured pixie haircut, light front bangs over the forehead, clean slender neck, prominent sharp jawline, and focused eyes.",
        "aliases": [
            "Woman with short textured pixie cut, front bangs, and sharp jawline.",
            "Female with short boyish haircut, clean neck, and focused gaze.",
            "Pixie cut female with textured bangs and slender neck."
        ],
        "keywords": ["female", "pixie cut", "short haircut", "textured bangs", "slender neck", "sharp jawline", "clean neck", "focused eyes"],
        "traits": {"gender": "Female", "hairLength": "Short", "hairStyle": "Textured pixie with bangs", "facialHair": "None", "eyebrows": "Clean straight", "jawline": "Sharp prominent", "chin": "Pointed", "expression": "Focused"}
    },
    "P5": {
        "title": "Female with Short Layered Crop and Heavy Forehead Fringe",
        "canonical": "Female with a short layered cropped haircut, heavier textured forehead fringe, delicate cheekbones, compact rounded chin, and quiet neutral expression.",
        "aliases": [
            "Woman with short layered hair, thick forehead fringe, and compact chin.",
            "Female with short crop haircut, full front bangs, and clean neck.",
            "Short layered fringe haircut female with delicate cheekbones."
        ],
        "keywords": ["female", "short layered hair", "forehead fringe", "front bangs", "delicate cheekbones", "compact chin", "clean neck", "quiet expression"],
        "traits": {"gender": "Female", "hairLength": "Short", "hairStyle": "Layered crop with heavy fringe", "facialHair": "None", "eyebrows": "Hidden by fringe", "jawline": "Delicate", "chin": "Compact rounded", "expression": "Quiet neutral"}
    },
    "P6": {
        "title": "Female Base with Voluminous Hair and Bold Eyebrows",
        "canonical": "Individual with long voluminous wavy dark hair draped over shoulders, thick prominent dark eyebrows, dark shaded chin contour, and alert gaze.",
        "aliases": [
            "Face with long voluminous wavy hair, bold thick eyebrows, and chin contour.",
            "Long wavy hair with thick dark eyebrows and shaded chin.",
            "Voluminous hair variant with bold eyebrows and shaded lower jaw."
        ],
        "keywords": ["female", "voluminous hair", "wavy hair", "thick eyebrows", "bold eyebrows", "chin contour", "jawline shading", "alert gaze"],
        "traits": {"gender": "Female", "hairLength": "Long", "hairStyle": "Voluminous wavy over shoulders", "facialHair": "Chin contour shading", "eyebrows": "Thick prominent", "jawline": "Wide contoured", "chin": "Shaded contour", "expression": "Alert"}
    },
    "P7": {
        "title": "Female with Short Tapered Hair and Side-Swept Bangs",
        "canonical": "Female with a very short tapered haircut, sleek side-swept bangs across the upper forehead, clean slender neck, and defined delicate lips.",
        "aliases": [
            "Woman with short tapered haircut, side-swept bangs, and slender neck.",
            "Female with very short crop, angled front fringe, and defined lips.",
            "Short tapered hair female with side-swept fringe and clean neck."
        ],
        "keywords": ["female", "short tapered hair", "side swept bangs", "angled fringe", "slender neck", "defined lips", "clean shaven", "delicate"],
        "traits": {"gender": "Female", "hairLength": "Very short", "hairStyle": "Tapered crop with side-swept bangs", "facialHair": "None", "eyebrows": "Soft straight", "jawline": "Slender", "chin": "Rounded", "expression": "Composed"}
    },
    "P8": {
        "title": "Female with Neat Cropped Hair and Feathered Fringe",
        "canonical": "Female with a neat short cropped haircut, feathered forehead fringe, high cheekbones, slender jawline, and a calm composed expression.",
        "aliases": [
            "Woman with neat short crop, feathered fringe, and high cheekbones.",
            "Female with short feathered haircut, clean neck, and calm expression.",
            "Cropped short-haired female with feathered bangs and slender jaw."
        ],
        "keywords": ["female", "short cropped hair", "feathered fringe", "high cheekbones", "slender jawline", "clean neck", "calm expression"],
        "traits": {"gender": "Female", "hairLength": "Short", "hairStyle": "Neat crop with feathered fringe", "facialHair": "None", "eyebrows": "Soft clean", "jawline": "Slender", "chin": "Rounded", "expression": "Calm composed"}
    },
    "P9": {
        "title": "Female with Asymmetrical Short Crop and Sweeping Side Fringe",
        "canonical": "Female with an asymmetrical short cropped haircut, sweeping side fringe, clear slender neck, smooth jawline, and attentive neutral eyes.",
        "aliases": [
            "Woman with asymmetrical short haircut, sweeping side fringe, and smooth jaw.",
            "Female with modern side-swept short hair and clear neck.",
            "Asymmetrical fringe short crop female with smooth jawline."
        ],
        "keywords": ["female", "asymmetrical hair", "short crop", "sweeping side fringe", "slender neck", "smooth jawline", "neutral eyes"],
        "traits": {"gender": "Female", "hairLength": "Short", "hairStyle": "Asymmetrical crop with sweeping side fringe", "facialHair": "None", "eyebrows": "Medium arched", "jawline": "Smooth slender", "chin": "Rounded", "expression": "Attentive neutral"}
    },

    # -------------------------------------------------------------------------
    # FOLDER V (Male face variations, 9 images: V1 - V9)
    # -------------------------------------------------------------------------
    "V1": {
        "title": "Bald Male with Thick Mustache and Intense Gaze",
        "canonical": "Adult male with a completely bald or shaved head, clean-shaven jaw and cheeks, prominent thick dark mustache, straight eyebrows, and an intense direct gaze.",
        "aliases": [
            "Bald male with a thick dark mustache and clean-shaven chin.",
            "Shaved head man with prominent mustache and intense gaze.",
            "Male with bald head, thick mustache, clean jaw, and straight brows."
        ],
        "keywords": ["male", "bald", "shaved head", "thick mustache", "dark mustache", "clean chin", "clean cheeks", "straight eyebrows", "intense gaze"],
        "traits": {"gender": "Male", "hairLength": "Bald", "hairStyle": "Shaved bald", "facialHair": "Thick prominent mustache", "eyebrows": "Straight dark", "jawline": "Square clean", "chin": "Clean-shaven", "expression": "Intense direct"}
    },
    "V2": {
        "title": "Clean-shaven Male with Buzz Cut and Strong Jaw",
        "canonical": "Male with a very short buzz cut haircut, clean-shaven face with light stubble shadow, strong angular square jawline, and firm neutral lips.",
        "aliases": [
            "Male with very short buzz cut and strong square jawline.",
            "Man with military buzz cut, clean-shaven face, and firm jaw.",
            "Short buzz cut male with light shadow and angular chin."
        ],
        "keywords": ["male", "buzz cut", "very short hair", "clean shaven", "light stubble shadow", "square jawline", "angular chin", "firm lips"],
        "traits": {"gender": "Male", "hairLength": "Very short", "hairStyle": "Close buzz cut", "facialHair": "Clean-shaven with faint shadow", "eyebrows": "Straight neat", "jawline": "Strong square", "chin": "Square", "expression": "Firm neutral"}
    },
    "V3": {
        "title": "Male with Short Crew Cut and Receding Temples",
        "canonical": "Male with short crew cut hair showing slight temple recession, completely clean-shaven face, straight brow ridge, and a square defined chin.",
        "aliases": [
            "Male with short crew cut hair, receding temples, and clean-shaven face.",
            "Man with short crew cut and square defined chin.",
            "Clean-shaven male with short hair and slight receding hairline."
        ],
        "keywords": ["male", "crew cut", "short hair", "receding hairline", "temple recession", "clean shaven", "square chin", "defined jawline"],
        "traits": {"gender": "Male", "hairLength": "Short", "hairStyle": "Crew cut with slight temple recession", "facialHair": "Clean-shaven", "eyebrows": "Straight neat", "jawline": "Defined square", "chin": "Square", "expression": "Composed"}
    },
    "V4": {
        "title": "Male with Classic Short Side-Parted Hair and Clean Shave",
        "canonical": "Male with neat classic short hair parted on the side, completely clean-shaven face, sharp defined jawline, and a calm professional expression.",
        "aliases": [
            "Male with short side-parted hair and clean-shaven jawline.",
            "Man with classic neat haircut, clean shave, and sharp jaw.",
            "Clean-shaven male with neat short hair and professional look."
        ],
        "keywords": ["male", "short hair", "side part", "classic haircut", "clean shaven", "sharp jawline", "calm expression", "no beard"],
        "traits": {"gender": "Male", "hairLength": "Short", "hairStyle": "Classic side-parted", "facialHair": "Clean-shaven", "eyebrows": "Neat straight", "jawline": "Sharp defined", "chin": "Square rounded", "expression": "Calm professional"}
    },
    "V5": {
        "title": "Male with Short Hair and Heavy Chevron Mustache",
        "canonical": "Male with short neat dark hair and a heavy prominent dark chevron mustache, clean-shaven chin and cheeks, and a firm serious expression.",
        "aliases": [
            "Male with short dark hair and a thick chevron mustache.",
            "Man with short hair, heavy mustache, and clean-shaven chin.",
            "Short hair male with prominent dark mustache and firm look."
        ],
        "keywords": ["male", "short hair", "thick mustache", "chevron mustache", "heavy mustache", "clean chin", "clean cheeks", "firm expression"],
        "traits": {"gender": "Male", "hairLength": "Short", "hairStyle": "Short neat", "facialHair": "Heavy chevron mustache", "eyebrows": "Straight dark", "jawline": "Square clean", "chin": "Clean", "expression": "Firm serious"}
    },
    "V6": {
        "title": "Male with Short Hair and Full Thick Beard",
        "canonical": "Male with short dark hair, a full thick dark beard and connected mustache covering the lower face and jawline, with deep-set focused eyes.",
        "aliases": [
            "Male with short hair and a full thick beard covering jaw and chin.",
            "Man with full dense beard, connected mustache, and short dark hair.",
            "Full beard and mustache male with short neat hair.",
            "Sikh gentleman or sardar look with full beard and mustache."
        ],
        "keywords": ["male", "full beard", "thick beard", "connected mustache", "full jaw beard", "chin beard", "short hair", "focused eyes", "sardar", "sikh"],
        "traits": {"gender": "Male", "hairLength": "Short", "hairStyle": "Short dark", "facialHair": "Full thick beard and connected mustache", "eyebrows": "Straight dark", "jawline": "Full bearded", "chin": "Full beard", "expression": "Focused"}
    },
    "V7": {
        "title": "Male with Medium Textured Hair and Long Sideburns",
        "canonical": "Male with medium-length textured dark hair, thick sideburns extending down the jawline, light facial stubble, and an angular square chin.",
        "aliases": [
            "Male with medium textured hair, long sideburns, and light stubble.",
            "Man with medium wavy hair, extended sideburns, and square chin.",
            "Medium-haired male with thick sideburns along the jaw."
        ],
        "keywords": ["male", "medium hair", "textured hair", "thick sideburns", "long sideburns", "jaw stubble", "light stubble", "square chin"],
        "traits": {"gender": "Male", "hairLength": "Medium", "hairStyle": "Textured medium with side volume", "facialHair": "Long thick sideburns and stubble", "eyebrows": "Straight", "jawline": "Angular with sideburns", "chin": "Square", "expression": "Neutral"}
    },
    "V8": {
        "title": "Male with Short Hair, Goatee and Connected Mustache",
        "canonical": "Male with short neat hair, a prominent dark goatee beard on the chin connected to a thick mustache, clean-shaven cheeks, and steady eyes.",
        "aliases": [
            "Male with short hair, dark chin goatee, and connected mustache.",
            "Man with short haircut, circle goatee, and clean cheeks.",
            "Goatee and mustache male with clean-shaven cheeks."
        ],
        "keywords": ["male", "short hair", "goatee", "chin beard", "connected mustache", "clean cheeks", "steady gaze"],
        "traits": {"gender": "Male", "hairLength": "Short", "hairStyle": "Short neat", "facialHair": "Prominent goatee and connected mustache", "eyebrows": "Straight", "jawline": "Clean cheeks with goatee", "chin": "Goatee beard", "expression": "Steady"}
    },
    "V9": {
        "title": "Male with High Top Hair, Light Eyebrows and Clean Shave",
        "canonical": "Male with high textured hair brushed up on top, faint light eyebrows, completely clean-shaven face with a smooth square jawline.",
        "aliases": [
            "Male with high brushed-up top hair, faint light eyebrows, and clean shave.",
            "Man with voluminous top hair, light brow line, and smooth jaw.",
            "High quiff male with faint eyebrows and clean-shaven face."
        ],
        "keywords": ["male", "high top hair", "brushed up hair", "quiff", "faint eyebrows", "light eyebrows", "clean shaven", "smooth jawline"],
        "traits": {"gender": "Male", "hairLength": "Short to medium top", "hairStyle": "High brushed-up quiff", "facialHair": "Clean-shaven", "eyebrows": "Faint light", "jawline": "Smooth square", "chin": "Clean", "expression": "Neutral"}
    },

    # -------------------------------------------------------------------------
    # FOLDER M (Male face variations, 9 images: M1 - M9)
    # -------------------------------------------------------------------------
    "M1": {
        "title": "Bald Male with Heavy Prominent Eyebrows",
        "canonical": "Mature male with a completely shaved bald head, heavy prominent dark eyebrows, clean-shaven jaw and chin, and a stern authoritative gaze.",
        "aliases": [
            "Bald male with heavy dark eyebrows and clean-shaven jaw.",
            "Shaved head man with thick prominent eyebrows and stern gaze.",
            "Bald man with strong brow ridge and clean-shaven face."
        ],
        "keywords": ["male", "bald", "shaved head", "heavy eyebrows", "thick eyebrows", "clean shaven", "stern gaze", "authoritative", "square jaw"],
        "traits": {"gender": "Male", "hairLength": "Bald", "hairStyle": "Shaved bald", "facialHair": "Clean-shaven", "eyebrows": "Heavy dark prominent", "jawline": "Square defined", "chin": "Square", "expression": "Stern authoritative"}
    },
    "M2": {
        "title": "Male with Receding Hairline and Dark Eyebrows",
        "canonical": "Mature male with short dark hair receding at the temples, heavy dark eyebrows, completely clean-shaven jawline, and steady focused eyes.",
        "aliases": [
            "Male with receding hairline, heavy dark eyebrows, and clean-shaven face.",
            "Man with short receding hair at temples and prominent dark brows.",
            "Clean-shaven male with receding dark hair and thick eyebrows."
        ],
        "keywords": ["male", "short hair", "receding hairline", "temple recession", "heavy eyebrows", "dark eyebrows", "clean shaven", "steady gaze"],
        "traits": {"gender": "Male", "hairLength": "Short", "hairStyle": "Receding at temples", "facialHair": "Clean-shaven", "eyebrows": "Heavy dark", "jawline": "Defined square", "chin": "Square", "expression": "Steady focused"}
    },
    "M3": {
        "title": "Male with Brushed-Back Hair, Light Brows and Wide Mouth",
        "canonical": "Male with dark hair brushed back from the forehead, faint light eyebrows, completely clean-shaven face with a wide composed mouth.",
        "aliases": [
            "Male with swept-back hair, light eyebrows, and clean-shaven face.",
            "Man with hair brushed back from forehead and wide composed mouth.",
            "Clean-shaven male with slicked back hair and faint eyebrows."
        ],
        "keywords": ["male", "brushed back hair", "swept back hair", "faint eyebrows", "light eyebrows", "clean shaven", "wide mouth", "composed"],
        "traits": {"gender": "Male", "hairLength": "Short", "hairStyle": "Brushed back from forehead", "facialHair": "Clean-shaven", "eyebrows": "Faint light", "jawline": "Square", "chin": "Rounded", "expression": "Wide composed"}
    },
    "M4": {
        "title": "Male with Classic Side Part and Defined Brow Ridge",
        "canonical": "Male with neat classic short hair parted on the left side, well-defined straight dark eyebrows, clean-shaven jaw and chin, and composed demeanor.",
        "aliases": [
            "Male with classic side-parted short hair, defined eyebrows, and clean shave.",
            "Man with neat professional side part and clean-shaven jaw.",
            "Short hair side part male with straight dark brows and clean chin."
        ],
        "keywords": ["male", "short hair", "side part", "classic haircut", "defined eyebrows", "clean shaven", "square jaw", "composed"],
        "traits": {"gender": "Male", "hairLength": "Short", "hairStyle": "Classic side part", "facialHair": "Clean-shaven", "eyebrows": "Defined straight dark", "jawline": "Square clean", "chin": "Square", "expression": "Composed"}
    },
    "M5": {
        "title": "Male with Short Hair and Heavy Chevron Mustache",
        "canonical": "Male with classic short dark hair, a prominent heavy dark chevron mustache covering the upper lip, clean-shaven chin and jaw, and firm eyes.",
        "aliases": [
            "Male with short dark hair and a heavy chevron mustache.",
            "Man with classic short haircut, thick mustache, and clean-shaven jaw.",
            "Heavy mustache male with clean chin and short hair."
        ],
        "keywords": ["male", "short hair", "thick mustache", "chevron mustache", "heavy mustache", "clean chin", "clean cheeks", "firm gaze"],
        "traits": {"gender": "Male", "hairLength": "Short", "hairStyle": "Short classic", "facialHair": "Heavy chevron mustache", "eyebrows": "Straight dark", "jawline": "Square clean", "chin": "Clean", "expression": "Firm"}
    },
    "M6": {
        "title": "Male with Short Hair and Massive Full Beard",
        "canonical": "Male with short dark hair, a dense heavy full beard and connected mustache covering the chin, cheeks, and jawline completely, with intense eyes.",
        "aliases": [
            "Male with short hair and a massive full dark beard covering the lower face.",
            "Man with heavy dense beard, full jaw coverage, and thick mustache.",
            "Full thick beard male with short dark hair.",
            "Male with sardar look, full dense dark beard and connected mustache.",
            "Sardar look male with full beard and authoritative appearance.",
            "Sikh man with full dense beard and mustache.",
            "sardar look",
            "sardar"
        ],
        "keywords": ["male", "full beard", "dense beard", "heavy beard", "connected mustache", "full jaw beard", "short hair", "intense eyes", "sardar", "sikh", "sardar look", "sikh look"],
        "traits": {"gender": "Male", "hairLength": "Short", "hairStyle": "Short dark", "facialHair": "Massive full dense beard and mustache", "eyebrows": "Dark straight", "jawline": "Heavily bearded", "chin": "Dense full beard", "expression": "Intense"}
    },
    "M7": {
        "title": "Male with Short Hair and Trimmed Circle Goatee",
        "canonical": "Male with neat short dark hair, a neatly trimmed circle goatee and mustache around the mouth, clean-shaven cheeks, and an attentive gaze.",
        "aliases": [
            "Male with short hair, trimmed circle goatee, and clean cheeks.",
            "Man with short haircut, neat goatee and mustache, and clean jawline.",
            "Circle goatee male with short hair and clean-shaven cheeks."
        ],
        "keywords": ["male", "short hair", "circle goatee", "trimmed goatee", "mustache", "clean cheeks", "attentive gaze"],
        "traits": {"gender": "Male", "hairLength": "Short", "hairStyle": "Short neat", "facialHair": "Trimmed circle goatee and mustache", "eyebrows": "Straight dark", "jawline": "Clean cheeks with goatee", "chin": "Trimmed goatee", "expression": "Attentive"}
    },
    "M8": {
        "title": "Male with Short Hair and Horseshoe Mustache with Goatee",
        "canonical": "Male with short dark hair, a heavy horseshoe mustache extending down to a chin goatee, clean outer cheeks, and a serious expression.",
        "aliases": [
            "Male with short hair, heavy horseshoe mustache, and chin goatee.",
            "Man with short dark hair, handlebar/horseshoe mustache, and chin beard.",
            "Horseshoe mustache and goatee male with clean cheeks."
        ],
        "keywords": ["male", "short hair", "horseshoe mustache", "handlebar mustache", "chin goatee", "clean cheeks", "serious expression"],
        "traits": {"gender": "Male", "hairLength": "Short", "hairStyle": "Short dark", "facialHair": "Horseshoe mustache with chin goatee", "eyebrows": "Straight dark", "jawline": "Clean cheeks with chin beard", "chin": "Goatee", "expression": "Serious"}
    },
    "M9": {
        "title": "Male with Long Wavy Hair and Full Rugged Beard",
        "canonical": "Male with long thick wavy dark hair with forehead fringe, a full thick beard and mustache covering the lower face, and a rugged weathered demeanor.",
        "aliases": [
            "Male with long wavy hair, full thick beard, and rugged look.",
            "Man with shoulder-length wavy hair and full dense beard.",
            "Long-haired bearded male with forehead fringe and rugged appearance."
        ],
        "keywords": ["male", "long wavy hair", "thick hair", "forehead fringe", "full beard", "rugged beard", "weathered", "connected mustache"],
        "traits": {"gender": "Male", "hairLength": "Long", "hairStyle": "Long thick wavy with fringe", "facialHair": "Full rugged beard and mustache", "eyebrows": "Hidden by fringe", "jawline": "Full bearded", "chin": "Bearded", "expression": "Rugged"}
    },

    # -------------------------------------------------------------------------
    # FOLDER D (Male face variations, 9 images: D1 - D9)
    # -------------------------------------------------------------------------
    "D1": {
        "title": "Clean-shaven Male with Textured Crop and Sharp Jaw",
        "canonical": "Young male with a short textured crop haircut, completely clean-shaven face, sharp angular jawline, defined chin, and alert focused eyes.",
        "aliases": [
            "Male with short textured crop, clean-shaven face, and sharp jawline.",
            "Man with modern short crop, sharp angular chin, and no facial hair.",
            "Clean-shaven male with textured short hair and sharp jaw."
        ],
        "keywords": ["male", "short textured crop", "crop haircut", "clean shaven", "sharp jawline", "defined chin", "alert eyes", "no facial hair"],
        "traits": {"gender": "Male", "hairLength": "Short", "hairStyle": "Short textured crop", "facialHair": "Clean-shaven", "eyebrows": "Straight neat", "jawline": "Sharp angular", "chin": "Defined", "expression": "Alert focused"}
    },
    "D2": {
        "title": "Clean-shaven Male with Classic Short Hair",
        "canonical": "Male with classic neat short dark hair, completely clean-shaven face with a faint shadow line, defined angular jawline, and calm neutral expression.",
        "aliases": [
            "Male with neat short classic hair and clean-shaven angular jaw.",
            "Man with short dark hair, clean-shaven face, and defined chin.",
            "Classic short hair male with clean shave and neutral expression."
        ],
        "keywords": ["male", "short classic hair", "clean shaven", "faint shadow", "angular jawline", "defined chin", "calm expression"],
        "traits": {"gender": "Male", "hairLength": "Short", "hairStyle": "Neat classic short", "facialHair": "Clean-shaven", "eyebrows": "Straight", "jawline": "Angular defined", "chin": "Defined", "expression": "Calm neutral"}
    },
    "D3": {
        "title": "Clean-shaven Male with Classic Short Hair (Variant 2)",
        "canonical": "Male with classic neat short dark hair, completely clean-shaven face with a faint shadow line, defined angular jawline, and calm neutral expression (verified twin of D2).",
        "aliases": [
            "Male with neat short hair, clean-shaven angular jaw (D3 duplicate variant).",
            "Man with short classic hair, clean shave, and angular jawline.",
            "Clean-shaven male with short dark hair and defined chin."
        ],
        "keywords": ["male", "short classic hair", "clean shaven", "faint shadow", "angular jawline", "defined chin", "calm expression", "duplicate variant"],
        "traits": {"gender": "Male", "hairLength": "Short", "hairStyle": "Neat classic short", "facialHair": "Clean-shaven", "eyebrows": "Straight", "jawline": "Angular defined", "chin": "Defined", "expression": "Calm neutral"}
    },
    "D4": {
        "title": "Clean-shaven Male with Voluminous Wavy Hair",
        "canonical": "Male with thick voluminous wavy dark hair extending to the ears, completely clean-shaven face, chiseled angular jaw, and composed neutral gaze.",
        "aliases": [
            "Male with voluminous wavy dark hair and clean-shaven chiseled jaw.",
            "Man with thick wavy hair over ears and clean-shaven angular face.",
            "Voluminous wavy hair male with no facial hair and sharp jaw."
        ],
        "keywords": ["male", "voluminous wavy hair", "thick hair", "ear length", "clean shaven", "chiseled jaw", "angular face", "composed gaze"],
        "traits": {"gender": "Male", "hairLength": "Medium", "hairStyle": "Voluminous wavy to ears", "facialHair": "Clean-shaven", "eyebrows": "Straight", "jawline": "Chiseled angular", "chin": "Defined", "expression": "Composed neutral"}
    },
    "D5": {
        "title": "Male with Voluminous Wavy Hair, Thick Mustache and Jaw Beard",
        "canonical": "Male with thick voluminous wavy dark hair, a prominent thick mustache and full beard covering the jawline and chin, with steady eyes.",
        "aliases": [
            "Male with voluminous wavy hair, thick mustache, and full jaw beard.",
            "Man with thick wavy hair, prominent mustache, and bearded jawline.",
            "Wavy-haired male with dense beard along jaw and thick mustache."
        ],
        "keywords": ["male", "voluminous wavy hair", "thick mustache", "full jaw beard", "chin beard", "bearded jawline", "steady gaze"],
        "traits": {"gender": "Male", "hairLength": "Medium", "hairStyle": "Voluminous wavy", "facialHair": "Thick mustache and full jaw beard", "eyebrows": "Straight", "jawline": "Full bearded", "chin": "Bearded", "expression": "Steady"}
    },
    "D6": {
        "title": "Male with Short Cropped Hair and Thick Dark Mustache",
        "canonical": "Male with a short cropped haircut, a prominent thick dark mustache covering the upper lip, completely clean-shaven cheeks and chin, and firm eyes.",
        "aliases": [
            "Male with short cropped hair and a thick dark mustache.",
            "Man with short crop, prominent mustache, and clean-shaven chin.",
            "Short-haired male with dark mustache and clean cheeks."
        ],
        "keywords": ["male", "short cropped hair", "thick mustache", "dark mustache", "clean chin", "clean cheeks", "firm eyes"],
        "traits": {"gender": "Male", "hairLength": "Short", "hairStyle": "Short cropped", "facialHair": "Thick dark mustache", "eyebrows": "Straight", "jawline": "Clean angular", "chin": "Clean", "expression": "Firm"}
    },
    "D7": {
        "title": "Male with Short Hair, Dark Mustache and Chin Goatee",
        "canonical": "Male with short neat hair, a dark mustache paired with a small trimmed chin goatee / soul patch, clean-shaven cheeks, and an alert expression.",
        "aliases": [
            "Male with short hair, dark mustache, and small chin goatee.",
            "Man with short haircut, mustache, soul patch/goatee, and clean cheeks.",
            "Mustache and chin goatee male with short dark hair."
        ],
        "keywords": ["male", "short hair", "mustache", "chin goatee", "soul patch", "clean cheeks", "alert expression"],
        "traits": {"gender": "Male", "hairLength": "Short", "hairStyle": "Short neat", "facialHair": "Mustache and small chin goatee", "eyebrows": "Straight", "jawline": "Clean cheeks with chin goatee", "chin": "Goatee soul patch", "expression": "Alert"}
    },
    "D8": {
        "title": "Male with Voluminous Wavy Hair and Full Connected Beard",
        "canonical": "Male with thick voluminous wavy dark hair, a full dense connected beard and thick mustache completely covering the lower face and jawline.",
        "aliases": [
            "Male with voluminous wavy hair and full dense beard and mustache.",
            "Man with thick wavy hair and full beard covering lower face.",
            "Voluminous wavy hair male with complete connected beard.",
            "Sardar look with voluminous hair and heavy beard."
        ],
        "keywords": ["male", "voluminous wavy hair", "full beard", "dense beard", "connected mustache", "full jaw coverage", "bearded chin", "sardar", "sikh"],
        "traits": {"gender": "Male", "hairLength": "Medium", "hairStyle": "Voluminous wavy", "facialHair": "Full dense connected beard and mustache", "eyebrows": "Straight", "jawline": "Full bearded", "chin": "Bearded", "expression": "Intense"}
    },
    "D9": {
        "title": "Male with Short Hair and Heavy Thick Beard",
        "canonical": "Male with short dark hair, a heavy thick beard covering the chin and jawline with a connected mustache, with a focused authoritative look.",
        "aliases": [
            "Male with short hair and heavy thick beard on chin and jawline.",
            "Man with short haircut, heavy dark beard, and connected mustache.",
            "Heavy beard male with short hair and full jaw coverage."
        ],
        "keywords": ["male", "short hair", "heavy beard", "thick beard", "chin beard", "jawline beard", "connected mustache", "focused look"],
        "traits": {"gender": "Male", "hairLength": "Short", "hairStyle": "Short dark", "facialHair": "Heavy thick beard and connected mustache", "eyebrows": "Straight", "jawline": "Heavy bearded", "chin": "Heavy beard", "expression": "Focused authoritative"}
    },
}


