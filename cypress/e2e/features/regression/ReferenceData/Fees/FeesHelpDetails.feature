Feature: Fees help details

  @regression @referenceData @fees @helpDetails @ARCPOC-2022
  Scenario: Expand and collapse fees help details
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reference data"
    And User Clicks On The Link Using Exact Text Match "Fees"
    And User Verify The Page Path Matches "^/reference-data/fees$"
    And User Sees Title of Page Contains "Fees"
    And User Sees Page Heading "Fees"
    And User Should See The Accordion "Help with fees" Collapsed
    When User Toggles The Accordion "Help with fees"
    Then User Should See The Accordion "Help with fees" Expanded
    And User Should See The Text "Search main and offsite fees by reference and/or description. Searches match part of the text and are not case sensitive." In The Accordion "Help with fees"
    And User Should See The Text "Active on defaults to today. Choose another date to find fees active on that date." In The Accordion "Help with fees"
    And User Should See The Text "Leave Reference and Description blank to find all fees active on the selected date." In The Accordion "Help with fees"
    And User Should See The Text "Amounts are shown in pounds sterling. £0.00 is a zero fee; Not available means the amount is missing." In The Accordion "Help with fees"
    And User Should See The Text "Your search and results are retained when switching between reference data tabs." In The Accordion "Help with fees"
    And User Should See The Text "Fees cannot be created or amended on this page." In The Accordion "Help with fees"
    And User Takes Screenshot "HelpDetails-Fees-Expanded"
    When User Toggles The Accordion "Help with fees"
    Then User Should See The Accordion "Help with fees" Collapsed
