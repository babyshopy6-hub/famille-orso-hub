
-- === Core tables ===
CREATE TABLE public.sub_families (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL UNIQUE,
  description text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.members (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id uuid UNIQUE,
  sub_family_id uuid REFERENCES public.sub_families(id) ON DELETE SET NULL,
  first_name text NOT NULL,
  last_name text NOT NULL,
  email text,
  phone text,
  birth_date date,
  is_sub_family_head boolean NOT NULL DEFAULT false,
  status text NOT NULL DEFAULT 'invited',
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.members (sub_family_id);

CREATE TABLE public.board_roles (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  code text NOT NULL UNIQUE,
  title text NOT NULL,
  description text NOT NULL,
  position int NOT NULL DEFAULT 0
);

CREATE TABLE public.board_assignments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  role_id uuid NOT NULL REFERENCES public.board_roles(id) ON DELETE CASCADE,
  active boolean NOT NULL DEFAULT true,
  started_at timestamptz NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX one_active_role_per_member ON public.board_assignments (member_id) WHERE active;
CREATE UNIQUE INDEX one_active_holder_per_role ON public.board_assignments (role_id) WHERE active;

CREATE TABLE public.app_settings (
  key text PRIMARY KEY,
  value jsonb NOT NULL DEFAULT '{}'::jsonb,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  token_hash text NOT NULL UNIQUE,
  first_name text NOT NULL,
  last_name text NOT NULL,
  email text,
  phone text,
  birth_date date,
  sub_family_id uuid REFERENCES public.sub_families(id) ON DELETE SET NULL,
  invited_by uuid REFERENCES public.members(id) ON DELETE SET NULL,
  member_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  expires_at timestamptz NOT NULL,
  used_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.dues_campaigns (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  campaign_type text NOT NULL DEFAULT 'annual',
  adult_amount numeric(10,2) NOT NULL DEFAULT 0,
  child_amount numeric(10,2) NOT NULL DEFAULT 0,
  start_date date NOT NULL,
  end_date date NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  rejection_comment text,
  created_by uuid REFERENCES public.members(id) ON DELETE SET NULL,
  decided_by uuid REFERENCES public.members(id) ON DELETE SET NULL,
  decided_at timestamptz,
  closing_report jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.payments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  campaign_id uuid NOT NULL REFERENCES public.dues_campaigns(id) ON DELETE CASCADE,
  sub_family_id uuid NOT NULL REFERENCES public.sub_families(id) ON DELETE CASCADE,
  amount numeric(10,2) NOT NULL,
  paid_at date NOT NULL DEFAULT current_date,
  method text NOT NULL DEFAULT 'transfer',
  recorded_by uuid REFERENCES public.members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.payments (campaign_id);

CREATE TABLE public.events (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text,
  location text,
  starts_at timestamptz NOT NULL,
  cancelled boolean NOT NULL DEFAULT false,
  created_by uuid REFERENCES public.members(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.event_rsvps (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  event_id uuid NOT NULL REFERENCES public.events(id) ON DELETE CASCADE,
  member_id uuid NOT NULL REFERENCES public.members(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (event_id, member_id)
);

CREATE TABLE public.messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  scope text NOT NULL DEFAULT 'public',
  title text,
  body text NOT NULL,
  author_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  parent_id uuid REFERENCES public.messages(id) ON DELETE CASCADE,
  created_at timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX ON public.messages (scope, created_at DESC);

CREATE TABLE public.documents (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  doc_type text NOT NULL DEFAULT 'minutes',
  storage_path text NOT NULL,
  author_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  deletion_requested_by uuid REFERENCES public.members(id) ON DELETE SET NULL,
  deletion_requested_at timestamptz,
  deletion_confirmed_by uuid REFERENCES public.members(id) ON DELETE SET NULL,
  deleted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  actor_id uuid REFERENCES public.members(id) ON DELETE SET NULL,
  action text NOT NULL,
  entity text NOT NULL,
  entity_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- === Helper functions ===
CREATE OR REPLACE FUNCTION public.current_member_id()
RETURNS uuid LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT id FROM public.members WHERE user_id = auth.uid() LIMIT 1;
$$;

CREATE OR REPLACE FUNCTION public.is_board_member(_user_id uuid)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.board_assignments ba
    JOIN public.members m ON m.id = ba.member_id
    WHERE m.user_id = _user_id AND ba.active
  );
$$;

CREATE OR REPLACE FUNCTION public.has_board_role(_user_id uuid, _code text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.board_assignments ba
    JOIN public.members m ON m.id = ba.member_id
    JOIN public.board_roles r ON r.id = ba.role_id
    WHERE m.user_id = _user_id AND ba.active AND r.code = _code
  );
$$;

-- === Grants ===
GRANT SELECT, INSERT, UPDATE, DELETE ON public.sub_families, public.members, public.board_roles,
  public.board_assignments, public.app_settings, public.invitations, public.dues_campaigns,
  public.payments, public.events, public.event_rsvps, public.messages, public.documents,
  public.audit_logs TO authenticated;
GRANT ALL ON public.sub_families, public.members, public.board_roles, public.board_assignments,
  public.app_settings, public.invitations, public.dues_campaigns, public.payments, public.events,
  public.event_rsvps, public.messages, public.documents, public.audit_logs TO service_role;

ALTER TABLE public.sub_families ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.members ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.board_roles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.board_assignments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.app_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.invitations ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dues_campaigns ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.event_rsvps ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.audit_logs ENABLE ROW LEVEL SECURITY;

-- === Policies: family-wide readable data (authenticated members only) ===
CREATE POLICY "family read sub_families" ON public.sub_families FOR SELECT TO authenticated USING (true);
CREATE POLICY "family read members" ON public.members FOR SELECT TO authenticated USING (true);
CREATE POLICY "self update member" ON public.members FOR UPDATE TO authenticated
  USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
CREATE POLICY "family read roles" ON public.board_roles FOR SELECT TO authenticated USING (true);
CREATE POLICY "family read assignments" ON public.board_assignments FOR SELECT TO authenticated USING (true);
CREATE POLICY "family read settings" ON public.app_settings FOR SELECT TO authenticated USING (true);

CREATE POLICY "family read campaigns" ON public.dues_campaigns FOR SELECT TO authenticated USING (true);
CREATE POLICY "family read payments" ON public.payments FOR SELECT TO authenticated USING (true);
CREATE POLICY "family read events" ON public.events FOR SELECT TO authenticated USING (true);
CREATE POLICY "family read rsvps" ON public.event_rsvps FOR SELECT TO authenticated USING (true);

CREATE POLICY "own rsvp insert" ON public.event_rsvps FOR INSERT TO authenticated
  WITH CHECK (member_id = public.current_member_id());
CREATE POLICY "own rsvp delete" ON public.event_rsvps FOR DELETE TO authenticated
  USING (member_id = public.current_member_id());

-- Discussions: public feed for everyone, board feed for board members only
CREATE POLICY "read public messages" ON public.messages FOR SELECT TO authenticated
  USING (scope = 'public' OR public.is_board_member(auth.uid()));
CREATE POLICY "write public messages" ON public.messages FOR INSERT TO authenticated
  WITH CHECK (
    author_id = public.current_member_id()
    AND (scope = 'public' OR public.is_board_member(auth.uid()))
  );
CREATE POLICY "delete own messages" ON public.messages FOR DELETE TO authenticated
  USING (author_id = public.current_member_id());

-- Archive: board only
CREATE POLICY "board read documents" ON public.documents FOR SELECT TO authenticated
  USING (public.is_board_member(auth.uid()) AND deleted_at IS NULL);
CREATE POLICY "board insert documents" ON public.documents FOR INSERT TO authenticated
  WITH CHECK (public.is_board_member(auth.uid()) AND author_id = public.current_member_id());

-- Invitations: sub-family heads and board see their own invites
CREATE POLICY "heads read own invitations" ON public.invitations FOR SELECT TO authenticated
  USING (invited_by = public.current_member_id() OR public.is_board_member(auth.uid()));

-- Audit log: board read only
CREATE POLICY "board read audit" ON public.audit_logs FOR SELECT TO authenticated
  USING (public.is_board_member(auth.uid()));

-- === Seed: board offices ===
INSERT INTO public.board_roles (code, title, description, position) VALUES
 ('president','Président','Représente la famille, arbitre les décisions et approuve les campagnes de cotisation. Peut se déclarer indisponible pour déléguer temporairement ses pouvoirs au Vice-Président.',1),
 ('vice_president','Vice-Président','Seconde le Président et reprend ses pouvoirs d''approbation lorsque celui-ci est déclaré indisponible.',2),
 ('treasurer','Trésorier','Crée et suit les campagnes de cotisation, enregistre les paiements de chaque sous-famille et produit le rapport de clôture.',3),
 ('deputy_treasurer','Trésorier Adjoint','Assiste la Trésorerie dans le suivi des paiements et la tenue des comptes.',4),
 ('secretary_general','Secrétaire Général','Rédige les procès-verbaux, dépose les documents aux archives et anime les discussions internes.',5),
 ('organization_secretary','Secrétaire à l''Organisation','Crée et organise les événements familiaux, gère les lieux, dates et annonces publiques.',6),
 ('auditor','Commissaire aux Comptes','Contrôle les comptes et confirme (ou non) les demandes de suppression de documents d''archive.',7),
 ('communication_officer','Chargé de Communication','Anime le fil public, relaie les décisions du Bureau vers toute la famille.',8);

INSERT INTO public.app_settings (key, value) VALUES ('president_unavailable', '{"active": false}'::jsonb);

-- === Seed: demo family data ===
INSERT INTO public.sub_families (id, name, description) VALUES
 ('11111111-1111-4111-8111-000000000001','Branche Antoine','Descendants d''Antoine Orso, installés à Bastia.'),
 ('11111111-1111-4111-8111-000000000002','Branche Marie-Jeanne','Descendants de Marie-Jeanne Orso, entre Ajaccio et Marseille.'),
 ('11111111-1111-4111-8111-000000000003','Branche Dominique','Descendants de Dominique Orso, région parisienne.'),
 ('11111111-1111-4111-8111-000000000004','Branche Séverine','Descendants de Séverine Orso, Corte et alentours.');

INSERT INTO public.members (id, sub_family_id, first_name, last_name, email, phone, birth_date, is_sub_family_head, status) VALUES
 ('22222222-2222-4222-8222-000000000001','11111111-1111-4111-8111-000000000001','Paul','Orso','paul.orso@famille-orso.fr','+33 6 11 22 33 44','1962-04-12',true,'active'),
 ('22222222-2222-4222-8222-000000000002','11111111-1111-4111-8111-000000000001','Hélène','Orso','helene.orso@famille-orso.fr',null,'1965-09-03',false,'active'),
 ('22222222-2222-4222-8222-000000000003','11111111-1111-4111-8111-000000000001','Léa','Orso',null,null,'2012-06-21',false,'active'),
 ('22222222-2222-4222-8222-000000000004','11111111-1111-4111-8111-000000000002','Marie-Jeanne','Orso','mj.orso@famille-orso.fr','+33 6 55 44 33 22','1958-01-30',true,'active'),
 ('22222222-2222-4222-8222-000000000005','11111111-1111-4111-8111-000000000002','Antoine','Orso','antoine.orso@famille-orso.fr',null,'1988-11-15',false,'active'),
 ('22222222-2222-4222-8222-000000000006','11111111-1111-4111-8111-000000000002','Chiara','Orso',null,null,'2016-02-08',false,'active'),
 ('22222222-2222-4222-8222-000000000007','11111111-1111-4111-8111-000000000003','Dominique','Orso','dominique.orso@famille-orso.fr','+33 6 77 88 99 00','1970-07-19',true,'active'),
 ('22222222-2222-4222-8222-000000000008','11111111-1111-4111-8111-000000000003','Sylvie','Orso','sylvie.orso@famille-orso.fr',null,'1974-03-25',false,'active'),
 ('22222222-2222-4222-8222-000000000009','11111111-1111-4111-8111-000000000004','Séverine','Orso','severine.orso@famille-orso.fr',null,'1980-12-01',true,'active'),
 ('22222222-2222-4222-8222-000000000010','11111111-1111-4111-8111-000000000004','Marc','Orso','marc.orso@famille-orso.fr',null,'1983-05-14',false,'active'),
 ('22222222-2222-4222-8222-000000000011','11111111-1111-4111-8111-000000000004','Tino','Orso',null,null,'2019-10-05',false,'active'),
 ('22222222-2222-4222-8222-000000000012','11111111-1111-4111-8111-000000000003','Julie','Orso','julie.orso@famille-orso.fr',null,'1996-08-22',false,'invited');

INSERT INTO public.board_assignments (member_id, role_id)
SELECT m.id, r.id FROM (VALUES
 ('22222222-2222-4222-8222-000000000001'::uuid,'president'),
 ('22222222-2222-4222-8222-000000000004'::uuid,'vice_president'),
 ('22222222-2222-4222-8222-000000000007'::uuid,'treasurer'),
 ('22222222-2222-4222-8222-000000000008'::uuid,'deputy_treasurer'),
 ('22222222-2222-4222-8222-000000000009'::uuid,'secretary_general'),
 ('22222222-2222-4222-8222-000000000010'::uuid,'organization_secretary'),
 ('22222222-2222-4222-8222-000000000002'::uuid,'auditor'),
 ('22222222-2222-4222-8222-000000000005'::uuid,'communication_officer')
) AS s(mid, code)
JOIN public.members m ON m.id = s.mid
JOIN public.board_roles r ON r.code = s.code;

INSERT INTO public.events (title, description, location, starts_at, created_by) VALUES
 ('Grand repas de famille','Le rendez-vous annuel de toute la famille Orso : repas partagé, photos et remise des nouvelles cartes de membre.','Maison familiale, Corte', now() + interval '18 days','22222222-2222-4222-8222-000000000010'),
 ('Assemblée générale annuelle','Présentation du rapport moral, du bilan de trésorerie et élection des offices vacants.','Salle des fêtes, Bastia', now() + interval '45 days','22222222-2222-4222-8222-000000000010'),
 ('Journée des cousins','Après-midi jeux et goûter pour les enfants et adolescents de la famille.','Parc de la Restonica', now() + interval '70 days','22222222-2222-4222-8222-000000000010'),
 ('Commémoration des anciens','Moment de recueillement suivi d''un café partagé.','Chapelle Saint-Antoine', now() - interval '40 days','22222222-2222-4222-8222-000000000010');

INSERT INTO public.dues_campaigns (title, campaign_type, adult_amount, child_amount, start_date, end_date, status, created_by, decided_by, decided_at) VALUES
 ('Cotisation annuelle 2026','annual',60,20, current_date - interval '20 days', current_date + interval '70 days','approved','22222222-2222-4222-8222-000000000007','22222222-2222-4222-8222-000000000001', now() - interval '19 days'),
 ('Soutien exceptionnel — toiture maison familiale','exceptional',40,0, current_date - interval '3 days', current_date + interval '30 days','pending','22222222-2222-4222-8222-000000000007', null, null);

INSERT INTO public.payments (campaign_id, sub_family_id, amount, paid_at, method, recorded_by)
SELECT c.id, '11111111-1111-4111-8111-000000000001', 140, current_date - interval '10 days','transfer','22222222-2222-4222-8222-000000000007'
FROM public.dues_campaigns c WHERE c.title = 'Cotisation annuelle 2026';
INSERT INTO public.payments (campaign_id, sub_family_id, amount, paid_at, method, recorded_by)
SELECT c.id, '11111111-1111-4111-8111-000000000003', 120, current_date - interval '6 days','cash','22222222-2222-4222-8222-000000000007'
FROM public.dues_campaigns c WHERE c.title = 'Cotisation annuelle 2026';

INSERT INTO public.messages (scope, title, body, author_id, created_at) VALUES
 ('public','Bienvenue sur l''espace Famille Orso','Cet espace est le nôtre : on y retrouve l''annuaire, les événements, les cotisations et les nouvelles de chacun. Bonne visite à tous.','22222222-2222-4222-8222-000000000005', now() - interval '5 days'),
 ('public','Photos du dernier rassemblement','Les photos de la journée à Corte sont en cours de tri, elles arrivent très vite dans les archives partagées.','22222222-2222-4222-8222-000000000005', now() - interval '2 days'),
 ('public','Nouvelle campagne de cotisation','La cotisation annuelle 2026 est ouverte. Merci aux chefs de sous-famille de se rapprocher de la Trésorerie.','22222222-2222-4222-8222-000000000007', now() - interval '19 days'),
 ('board','Ordre du jour du prochain bureau','1) Validation de la campagne exceptionnelle toiture 2) Point archives 3) Préparation de l''assemblée générale.','22222222-2222-4222-8222-000000000009', now() - interval '1 days'),
 ('board','Rappel — double validation des suppressions','Toute suppression de document doit être demandée par un office et confirmée par un autre (Président / Commissaire aux comptes).','22222222-2222-4222-8222-000000000002', now() - interval '8 days');

INSERT INTO public.documents (name, doc_type, storage_path, author_id, created_at) VALUES
 ('PV Assemblée générale 2025','minutes','archive/pv-ag-2025.pdf','22222222-2222-4222-8222-000000000009', now() - interval '200 days'),
 ('Bilan financier 2025','report','archive/bilan-2025.pdf','22222222-2222-4222-8222-000000000007', now() - interval '150 days'),
 ('Statuts de la Famille Orso','statutes','archive/statuts.pdf','22222222-2222-4222-8222-000000000009', now() - interval '900 days');
