# Spec Delta

## Purpose

Defines how saved templates populate individual and bulk compositions safely.

## ADDED Requirements

### Requirement: Reuse templates in both composition modes
The system SHALL allow a saved template to populate an individual or bulk composition.

#### Scenario: Apply template
- **WHEN** the user applies a template to a composition
- **THEN** its subject and body SHALL populate the editable composition without modifying the saved template or recipient groups.

## Authority

Product capability coverage; existing JMAP runtime evidence records template reuse patterns but does not prove Simple Mailer implementation.
