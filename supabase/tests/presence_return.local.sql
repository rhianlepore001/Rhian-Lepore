\set ON_ERROR_STOP 1
\ir presence_return.harness.sql
\ir ../migrations/20261121083646_verified_booking_reviews.sql
\ir ../migrations/20261124133813_establishment_sites.sql
\ir ../migrations/20261125180000_establishment_sites_v2.sql
\ir ../migrations/20261126120000_establishment_sites_v3_location.sql
\ir ../migrations/20261204120000_establishment_sites_v4_typography_colors.sql
\ir ../migrations/20261222120000_presence_return.sql
\ir presence_return.verify.sql
\ir ../migrations/20261223131153_presence_traffic.sql
\ir ../migrations/20261223131502_presence_payment_lookup.sql
\ir presence_traffic.verify.sql
\ir presence_traffic.volume.sql
\ir presence_payment_lookup.rollback.sql
\ir presence_traffic.rollback.sql
\ir presence_return.rollback.sql
