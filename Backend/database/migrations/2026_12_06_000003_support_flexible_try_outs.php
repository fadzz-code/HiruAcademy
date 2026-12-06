<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

return new class extends Migration
{
    public function up(): void
    {
        DB::unprepared(<<<'SQL'
            ALTER TABLE try_outs
                ADD COLUMN session_format varchar(8) NOT NULL DEFAULT 'jlpt',
                ADD COLUMN session_count smallint NOT NULL DEFAULT 3,
                ADD CONSTRAINT try_out_session_config CHECK (
                    (session_format = 'jlpt' AND session_count = 3) OR (
                        session_format = 'flexible' AND session_count IN (1, 2)
                        AND session_duration_minutes IS NOT NULL AND break_duration_minutes IS NOT NULL
                        AND CASE WHEN session_count = 1 THEN break_duration_minutes = 0 ELSE break_duration_minutes > 0 END
                    )
                );
            CREATE FUNCTION valid_try_out_options(choices jsonb, minimum integer, maximum integer) RETURNS boolean
            LANGUAGE sql IMMUTABLE STRICT AS $$
                SELECT CASE WHEN jsonb_typeof(choices) <> 'object' THEN false ELSE (
                    SELECT count(*) BETWEEN minimum AND maximum
                        AND bool_and(key = chr(64 + position::integer) AND jsonb_typeof(value) = 'string' AND btrim(value #>> '{}') <> '')
                    FROM (SELECT key, value, row_number() OVER (ORDER BY key COLLATE "C") AS position FROM jsonb_each(choices)) entries
                ) END
            $$;
            ALTER TABLE try_out_questions
                ADD COLUMN audio_source varchar(8),
                DROP CONSTRAINT try_out_questions_session_check,
                DROP CONSTRAINT try_out_questions_options_check,
                DROP CONSTRAINT try_out_questions_correct_option_check,
                ADD CONSTRAINT try_out_question_format CHECK (
                    jsonb_exists(options, correct_option) AND CASE
                    WHEN session IN ('session_1', 'session_2') THEN valid_try_out_options(options, 3, 26)
                        AND audio_source IS NOT NULL AND audio_source IN ('none', 'live', 'file')
                        AND (audio_source = 'file' OR audio_url IS NULL)
                    ELSE session IN ('vocabulary_kanji', 'grammar', 'reading', 'audio')
                        AND valid_try_out_options(options, 4, 4) AND audio_source IS NULL END
                );
            ALTER TABLE try_out_attempts DROP CONSTRAINT try_out_attempts_check2,
                ADD CONSTRAINT try_out_attempts_check2 CHECK (
                    status <> 'completed' OR current_session = CASE
                        WHEN grading_snapshot->>'session_format' = 'flexible' THEN (grading_snapshot->>'session_count')::integer
                        WHEN jsonb_exists((grading_snapshot->'session_duration_minutes')::jsonb, 'grammar_reading') THEN 3
                        ELSE 4 END
                );
            SQL);
    }

    public function down(): void
    {
        if (DB::table('try_outs')->where('session_format', 'flexible')->exists()
            || DB::table('try_out_attempts')->where('grading_snapshot->session_format', 'flexible')->exists()) {
            throw new RuntimeException('Rollback would invalidate flexible Try Out data.');
        }

        DB::unprepared(<<<'SQL'
            ALTER TABLE try_out_attempts DROP CONSTRAINT try_out_attempts_check2,
                ADD CONSTRAINT try_out_attempts_check2 CHECK (status <> 'completed' OR current_session = 4) NOT VALID;
            ALTER TABLE try_out_questions DROP CONSTRAINT try_out_question_format, DROP COLUMN audio_source,
                ADD CONSTRAINT try_out_questions_session_check CHECK (session IN ('vocabulary_kanji', 'grammar', 'reading', 'audio')),
                ADD CONSTRAINT try_out_questions_options_check CHECK (
                    jsonb_typeof(options) = 'object' AND jsonb_exists_all(options, ARRAY['A','B','C','D'])
                    AND options - ARRAY['A','B','C','D'] = '{}'::jsonb
                    AND jsonb_typeof(options->'A') = 'string' AND jsonb_typeof(options->'B') = 'string'
                    AND jsonb_typeof(options->'C') = 'string' AND jsonb_typeof(options->'D') = 'string'
                ),
                ADD CONSTRAINT try_out_questions_correct_option_check CHECK (correct_option IN ('A', 'B', 'C', 'D'));
            DROP FUNCTION valid_try_out_options(jsonb, integer, integer);
            ALTER TABLE try_outs DROP CONSTRAINT try_out_session_config, DROP COLUMN session_format, DROP COLUMN session_count;
            SQL);
    }
};
