Feature: Result codes help details

  @regression @referenceData @resultcodes @helpDetails @ARCPOC-2006 @ARCPOC-2020
  Scenario: Expand and collapse result codes help details
    When User Signs In With Microsoft SSO As "user1"
    Then User Clicks On The Link Using Exact Text Match "Reference data"
    And User Clicks On The Link Using Exact Text Match "Result codes"
    And User Verify The Page Path Matches "^/reference-data/result-codes$"
    And User Sees Title of Page Contains "Result codes"
    And User Sees Page Heading "Result codes"
    And User Should See The Accordion "Help with result codes" Collapsed
    When User Toggles The Accordion "Help with result codes"
    Then User Should See The Accordion "Help with result codes" Expanded
    And User Should See The Text "Use this page to search for result codes by code and/or title." In The Accordion "Help with result codes"
    And User Should See The Text "Active on defaults to today. Choose another date to find result codes active on that date." In The Accordion "Help with result codes"
    And User Should See The Text "Leave Code and Title blank to find all result codes active on the selected date." In The Accordion "Help with result codes"
    And User Should See The Text "Your search and results are retained when switching between reference data tabs." In The Accordion "Help with result codes"
    And User Should See The Text "Result codes cannot be created or amended on this page." In The Accordion "Help with result codes"
    And User Takes Screenshot "HelpDetails-ResultCodes-Expanded"
    When User Toggles The Accordion "Help with result codes"
    Then User Should See The Accordion "Help with result codes" Collapsed
