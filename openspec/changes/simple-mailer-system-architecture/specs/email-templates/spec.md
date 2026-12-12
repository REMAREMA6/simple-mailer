# Spec Delta

## Purpose

Defines named reusable subject-and-body templates for outbound messages.

## ADDED Requirements

### Requirement: Persist named templates
The system SHALL allow the user to create, view, edit and delete named templates containing a subject and body.

#### Scenario: Save template
- **WHEN** the user saves a named template
- **THEN** the subject and body SHALL be persisted independently of any draft or send operation.

## Authority

Product capability coverage and the accepted template/reuse capability map; template persistence is limited to outbound composition.
